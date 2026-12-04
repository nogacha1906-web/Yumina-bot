const { Readable } = require('stream');
const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, StreamType, getVoiceConnection } = require('@discordjs/voice');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

let connection = null;
let player = null;

client.once('clientReady', () => console.log(`Yumina online! ${client.user.tag}`));

// ===== FUNGSI SUARA (FISH AUDIO GRATIS) =====
async function speakText(guild, channel, text) {
  try {
    if (!connection || connection.joinConfig.channelId !== channel.id) {
      if (connection) try { connection.destroy(); } catch(e){}
      connection = joinVoiceChannel({ channelId: channel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
      player = createAudioPlayer();
      player.on('error', e => console.log('Player error:', e.message));
      connection.subscribe(player);
      console.log('Join voice baru:', channel.id);
    }
    // Paksa unmute
    if (guild.members.me?.voice) {
      if (guild.members.me.voice.serverMute) await guild.members.me.voice.setMute(false).catch(()=>{});
      if (guild.members.me.voice.serverDeaf) await guild.members.me.voice.setDeaf(false).catch(()=>{});
    }

    console.log('Coba voice:', text);
    const res = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + process.env.FISH_API_KEY, 'Content-Type': 'application/json', 'model': 's2.1-pro-free' },
      body: JSON.stringify({ text: text, reference_id: process.env.FISH_VOICE_ID, format: 'mp3', model: 's2.1-pro-free', mp3_bitrate: 128, normalize: true })
    });
    if (!res.ok) { 
      const t = await res.text(); 
      console.log('Fish error:', t.slice(0,300)); 
      return false; 
    }
    const buf = Buffer.from(await res.arrayBuffer());
    console.log('Dapet audio:', buf.length);
    if (buf.length < 1000) return false;

    const resource = createAudioResource(Readable.from(buf), { inputType: StreamType.Arbitrary, inlineVolume: true });
    resource.volume.setVolume(1.0);
    player.play(resource);
    player.once(AudioPlayerStatus.Playing, () => console.log('SUDAH BUNYI!'));
    return true;
  } catch(e) { console.log('TTS Error:', e.message); return false; }
}

// ===== FUNGSI OTAK (GROQ) =====
async function getAIReply(userText, userName) {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + process.env.GROQ_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: `Kamu adalah Yumina, pacar virtual yang manja, lucu, sayang banget sama ${userName} (panggil dia aa / touya). Jawab dengan bahasa Indonesia gaul, singkat, manja, pake emoji dikit. Jangan panjang-panjang, maksimal 2 kalimat.` },
          { role: 'user', content: userText }
        ],
        max_tokens: 150,
        temperature: 0.8
      })
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content || 'Hmm?';
  } catch(e) { console.log('Groq error:', e.message); return 'Aku lagi pusing aa, coba lagi ya'; }
}

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;

  // --- COMMAND VOICE ---
  if (msg.content === '!join') {
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    connection = joinVoiceChannel({ channelId: msg.member.voice.channel.id, guildId: msg.guild.id, adapterCreator: msg.guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
    player = createAudioPlayer(); player.on('error', e => console.log('Player error:', e.message)); connection.subscribe(player);
    return msg.reply('Yumina udah join! Coba `!ngomong halo`');
  }
  if (msg.content === '!leave') { 
    try { getVoiceConnection(msg.guild.id)?.destroy(); connection=null; } catch(e){} 
    return msg.reply('Dadah aa!'); 
  }
  if (msg.content.startsWith('!ngomong ')) {
    const teks = msg.content.slice(9).trim();
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    const m = await msg.reply('Siap aa, Yumina ngomong dulu ya...');
    const ok = await speakText(msg.guild, msg.member.voice.channel, teks);
    if (ok) await m.edit(`Yumina: ${teks}`);
    else await m.edit('Gagal bikin suara, cek log Railway (kalau 402, voice itu gak support model gratis)');
    return;
  }

  // --- MENTION / CHAT + AUTO NGOMONG ---
  const isMention = msg.mentions.has(client.user);
  const isReplyToBot = msg.reference && (await msg.fetchReference().catch(()=>null))?.author?.id === client.user.id;

  if (isMention || isReplyToBot) {
    const cleanText = msg.content.replace(/<@!?\d+>/g, '').trim() || 'halo';
    const reply = await getAIReply(cleanText, msg.author.username);
    await msg.reply(reply);
    // Kalau user lagi di voice, otomatis ngomong juga
    if (msg.member.voice.channel) {
      await speakText(msg.guild, msg.member.voice.channel, reply);
    }
    return;
  }
});

client.login(process.env.DISCORD_TOKEN);
