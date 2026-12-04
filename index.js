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
  } catch(e) {}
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
        'Content-Type': 'application/json',
        'model': 's2.1-pro-free'
      },
      body: JSON.stringify({
        text: text,
        reference_id: process.env.FISH_VOICE_ID,
        format: 'mp3',
        model: 's2.1-pro-free',
        mp3_bitrate: 128,
        normalize: true,
        latency: 'normal'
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
    if (!ok) loading.edit('Masih gagal, cek log Railway, kalau 402 berarti credit habis, tapi ini udah pake model gratis harusnya aman!');
    return;
  }

  // AI CHAT - kalau ada GROQ baru jalan, kalau gak ada gak error
  const isMention = msg.mentions.has(client.user);
  if (isMention) {
    let prompt = msg.content.replace(/<@!?\d+>/g, '').trim();
    if (!prompt) prompt = 'halo';
    if (!process.env.GROQ_API_KEY) return msg.reply('Halo Touya! Aku di sini, coba `!ngomong halo` biar aku ngomong!');

    try {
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
      let replyText = aiData.choices?.[0]?.message?.content || 'Halo Touya!';
      await msg.reply(replyText);
      if (msg.member?.voice?.channel) await speakText(msg.guild, msg.member.voice.channel, replyText);
    } catch(e) {
      msg.reply('Halo Touya! Ada apa?');
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
