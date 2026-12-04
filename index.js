const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus, StreamType, getVoiceConnection } = require('@discordjs/voice');
const ffmpeg = require('ffmpeg-static');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMembers
  ]
});

console.log('FFMPEG:', ffmpeg);

let connection = null;
let player = null;

client.once('ready', () => {
  console.log(`Yumina online! Login sebagai ${client.user.tag}`);
});

async function forceUnmute(guild) {
  try {
    const me = guild.members.me;
    if (me && me.voice) {
      if (me.voice.serverMute) await me.voice.setMute(false).catch(()=>{});
      if (me.voice.serverDeaf) await me.voice.setDeaf(false).catch(()=>{});
      if (me.voice.selfMute) await me.voice.setMute(false).catch(()=>{});
      if (me.voice.selfDeaf) await me.voice.setDeaf(false).catch(()=>{});
    }
  } catch(e) { console.log('Unmute gagal:', e.message); }
}

async function speakText(guild, channel, text) {
  if (!connection) {
    connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });
    player = createAudioPlayer();
    connection.subscribe(player);
    connection.on(VoiceConnectionStatus.Ready, () => console.log('Voice READY'));
  }

  await forceUnmute(guild);

  console.log('Coba voice:', text);
  try {
    const res = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + process.env.FISH_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text: text,
        reference_id: process.env.FISH_VOICE_ID,
        format: 'mp3',
        mp3_bitrate: 128,
        normalize: true
      })
    });

    if (!res.ok) {
      const errTxt = await res.text();
      console.log('Fish error:', errTxt);
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    console.log('Dapet audio, ukuran:', buf.length);
    if (buf.length < 1000) return null;

    const resource = createAudioResource(buf, { inputType: StreamType.Arbitrary, inlineVolume: true });
    resource.volume.setVolume(1.0);
    
    await forceUnmute(guild);
    player.play(resource);

    player.once(AudioPlayerStatus.Playing, () => console.log('SUDAH BUNYI!'));
    player.once(AudioPlayerStatus.Idle, () => console.log('Selesai ngomong'));
    return true;
  } catch(e) {
    console.log('TTS Error:', e);
    return null;
  }
}

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;

  // === COMMAND VOICE ===
  if (msg.content === '!join') {
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    connection = joinVoiceChannel({
      channelId: msg.member.voice.channel.id,
      guildId: msg.guild.id,
      adapterCreator: msg.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });
    player = createAudioPlayer();
    connection.subscribe(player);
    setTimeout(() => forceUnmute(msg.guild), 1000);
    return msg.reply('Yumina udah join! Coba `!ngomong halo`');
  }

  if (msg.content === '!leave') {
    try { getVoiceConnection(msg.guild.id)?.destroy(); connection = null; } catch(e){}
    return msg.reply('Dadah aa!');
  }

  if (msg.content.startsWith('!ngomong ')) {
    const teks = msg.content.slice(9).trim();
    if (!teks) return msg.reply('Mau ngomong apa? Contoh: `!ngomong halo touya`');
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    
    const loading = await msg.reply(`Yumina: "${teks}"`);
    const ok = await speakText(msg.guild, msg.member.voice.channel, teks);
    if (!ok) loading.edit('Gagal bikin suara, cek FISH_API_KEY di Railway!');
    return;
  }

  // === AI CHAT + OTOMATIS NGOMONG ===
  // Kalau di mention atau di DM, jawab pake AI terus ngomong di voice
  const isMention = msg.mentions.has(client.user);
  const isReplyToYumina = msg.reference && (await msg.fetchReference().catch(()=>null))?.author?.id === client.user.id;

  if (isMention || isReplyToYumina || msg.channel.name?.includes('yumuna') || msg.channel.name?.includes('yumina')) {
    let prompt = msg.content.replace(/<@!?\d+>/g, '').trim();
    if (!prompt) prompt = 'halo';

    try {
      // Groq AI
      const aiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + process.env.GROQ_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'Kamu adalah Yumina, pacar virtual yang manja, imut, sayang banget sama Touya. Jawab singkat, manja, pake bahasa Indonesia gaul, panggil dia Touya. Maksimal 2 kalimat.' },
            { role: 'user', content: prompt }
          ],
          max_tokens: 150
        })
      });
      const aiData = await aiRes.json();
      let replyText = aiData.choices?.[0]?.message?.content || 'Halo Touya! Ada apa?';
      
      await msg.reply(replyText);

      // Kalau Touya lagi di voice, Yumina ikut ngomong
      if (msg.member?.voice?.channel) {
        await speakText(msg.guild, msg.member.voice.channel, replyText);
      }
    } catch(e) {
      console.log('AI Error:', e);
      msg.reply('Halo Touya! Ada yang bisa dibantu?');
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
