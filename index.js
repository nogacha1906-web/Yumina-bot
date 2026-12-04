const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus, StreamType, getVoiceConnection } = require('@discordjs/voice');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

let connection = null;
let player = null;

client.once('clientReady', () => console.log(`Yumina online! ${client.user.tag}`));

async function speakText(guild, channel, text) {
  try {
    if (!connection) {
      connection = joinVoiceChannel({ channelId: channel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
      player = createAudioPlayer();
      connection.subscribe(player);
    }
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
      console.log('Fish error:', t.slice(0,200));
      return false;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    console.log('Dapet audio:', buf.length);
    if (buf.length < 1000) return false;
    const resource = createAudioResource(buf, { inputType: StreamType.Arbitrary, inlineVolume: true });
    resource.volume.setVolume(1.0);
    player.play(resource);
    player.once(AudioPlayerStatus.Playing, () => console.log('SUDAH BUNYI!'));
    return true;
  } catch(e) { console.log('TTS Error:', e.message); return false; }
}

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;
  if (msg.content === '!join') {
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    connection = joinVoiceChannel({ channelId: msg.member.voice.channel.id, guildId: msg.guild.id, adapterCreator: msg.guild.voiceAdapterCreator, selfDeaf: false, selfMute: false });
    player = createAudioPlayer(); connection.subscribe(player);
    return msg.reply('Yumina udah join!');
  }
  if (msg.content === '!leave') { try { getVoiceConnection(msg.guild.id)?.destroy(); connection=null; } catch(e){} return msg.reply('Dadah!'); }
  if (msg.content.startsWith('!ngomong ')) {
    const teks = msg.content.slice(9).trim();
    if (!msg.member.voice.channel) return msg.reply('Masuk voice dulu aa!');
    const ok = await speakText(msg.guild, msg.member.voice.channel, teks);
    if (!ok) msg.reply('Gagal, cek log Railway - kalau 402 berarti voice itu gak bisa di model gratis');
    return;
  }
});

client.login(process.env.DISCORD_TOKEN);
