const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus, entersState, StreamType } = require('@discordjs/voice');
const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

const FISH_KEY = process.env.FISH_API_KEY;
const MODEL_ID = process.env.FISH_MODEL_ID || "c2b8e6e5e8a04c2f9a8d2e5b8a3f7d6c"; // ganti sama model Yumina aa

let connection = null;
let player = createAudioPlayer();

player.on('stateChange', (oldS, newS) => console.log('PLAYER:', oldS.status, '->', newS.status));
player.on('error', e => console.log('PLAYER ERROR:', e.message));

player.on(AudioPlayerStatus.Playing, () => console.log('SUDAH BUNYI LEWAT FILE! ADA IJO NYA!'));
player.on(AudioPlayerStatus.Idle, () => console.log('SELESAI BUNYI'));

async function getTTS(text) {
  console.log('Minta TTS:', text);
  const res = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${FISH_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text, reference_id: MODEL_ID, format: 'mp3' })
  });
  if (!res.ok) {
    console.log('Fish gagal:', res.status);
    return null;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  console.log('Dapet audio:', buf.length);
  return buf;
}

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;
  const content = msg.content.trim();

  if (content === '!join') {
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    connection = joinVoiceChannel({
      channelId: msg.member.voice.channel.id,
      guildId: msg.guild.id,
      adapterCreator: msg.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });
    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 15000);
      console.log('VOICE READY!');
      connection.subscribe(player);
      msg.reply('Yumina udah join! Gas !ngomong');
    } catch (e) { console.log('Gagal connect:', e.message); msg.reply('Gagal join voice, coba lagi!'); }
  }

  if (content === '!leave') {
    if (connection) { connection.destroy(); connection = null; }
    msg.reply('Yumina cabut dulu ya!');
  }

  if (content.startsWith('!ngomong')) {
    const text = content.replace('!ngomong', '').trim() || 'Halo touya sayang!';
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');

    if (!connection) {
      connection = joinVoiceChannel({
        channelId: msg.member.voice.channel.id,
        guildId: msg.guild.id,
        adapterCreator: msg.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: false
      });
      await entersState(connection, VoiceConnectionStatus.Ready, 15000);
      connection.subscribe(player);
    }

    msg.reply('Siap aa, Yumina ngomong dulu ya...');
    const audioBuf = await getTTS(text);
    if (!audioBuf) return msg.reply('Fish nya lagi error aa, coba lagi!');

    fs.writeFileSync('/tmp/yumina.mp3', audioBuf);
    console.log('File ditulis:', fs.statSync('/tmp/yumina.mp3').size);

    const resource = createAudioResource('/tmp/yumina.mp3', {
      inputType: StreamType.Arbitrary,
      inlineVolume: true
    });
    resource.volume.setVolume(1.0);
    player.play(resource);
  }

  // CHAT BIASA - tetep jawab kaya biasa
  if (!content.startsWith('!')) {
    // Biarin logic chat AI aa yang lama disini, atau simple reply:
    // msg.reply('Halo touya!'); // hapus // ini kalau mau pake AI lama
  }
});

client.login(process.env.DISCORD_TOKEN);
