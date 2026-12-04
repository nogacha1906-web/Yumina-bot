const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, getVoiceConnection } = require('@discordjs/voice');
const ffmpeg = require('ffmpeg-static');
const fs = require('fs');

// Kasih tau Discord dimana ffmpeg nya
process.env.FFMPEG_PATH = ffmpeg;

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const FISH_KEY = process.env.FISH_KEY;

const VOICE_IDS = [
  "f93821dbcde1465ea30e92a14787170e",
  "59cb5987c7a44c9eb79bb9c8a341b5c8"
];

let player = createAudioPlayer();
player.on('error', e => console.log("Player Error:", e.message));

client.once('ready', () => {
  console.log(`Yumina online! Login sebagai ${client.user.tag}`);
  console.log(`FFMPEG di: ${ffmpeg}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  const args = message.content.trim().split(/ +/);
  const cmd = args.shift().toLowerCase();

  if (cmd === '!join') {
    const vc = message.member?.voice.channel;
    if (!vc) return message.reply("Aa join voice dulu!");
    const conn = joinVoiceChannel({ 
      channelId: vc.id, 
      guildId: vc.guild.id, 
      adapterCreator: vc.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });
    player = createAudioPlayer();
    conn.subscribe(player);
    return message.reply("Yumina udah join! Tanda mute ilang kan? Coba `!ngomong halo touya`");
  }

  if (cmd === '!leave') {
    const conn = getVoiceConnection(message.guild.id);
    if (conn) conn.destroy();
    return message.reply("Yumina cabut dulu ya!");
  }

  if (cmd === '!ngomong') {
    const text = args.join(' ');
    if (!text) return message.reply("Mau ngomong apa? Contoh: `!ngomong halo touya`");
    const vc = message.member?.voice.channel;
    if (!vc) return message.reply("Join voice dulu aa! Yumina gak denger kalau aa gak di voice.");

    let conn = getVoiceConnection(message.guild.id);
    if (!conn) {
      conn = joinVoiceChannel({ 
        channelId: vc.id, 
        guildId: vc.guild.id, 
        adapterCreator: vc.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: false
      });
      conn.subscribe(player);
    }

    const loading = await message.reply(`Yumina lagi mikir: "${text}"...`);
    
    for (const voiceId of VOICE_IDS) {
      try {
        console.log(`Coba voice ${voiceId.slice(0,8)}...`);
        const res = await fetch("https://api.fish.audio/v1/tts", {
          method: "POST",
          headers: { 
            "Authorization": `Bearer ${FISH_KEY}`, 
            "Content-Type": "application/json",
            "model": "s2.1-pro-free"
          },
          body: JSON.stringify({
            text: text,
            reference_id: voiceId,
            format: "mp3",
            mp3_bitrate: 128,
            latency: "normal"
          })
        });

        if (!res.ok) {
          const t = await res.text();
          console.log("Fish Error:", res.status, t.slice(0,200));
          continue;
        }

        const arrayBuffer = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        console.log("Dapet audio, ukuran:", buffer.length);
        if (buffer.length < 1000) continue;

        fs.writeFileSync("yumina.mp3", buffer);
        const resource = createAudioResource("yumina.mp3", { inlineVolume: true });
        resource.volume.setVolume(1.0);
        player.play(resource);
        console.log("LAGI MUTEK SUARA...");
        await loading.edit(`Yumina: "${text}"`);
        return;

      } catch (e) {
        console.log("Gagal:", e.message);
      }
    }
    await loading.edit(`Duh aa, Fish lagi penuh semua. Coba lagi 1 menit ya!`);
  }
});

client.login(DISCORD_TOKEN);
