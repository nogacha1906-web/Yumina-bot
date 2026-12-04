const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, getVoiceConnection } = require('@discordjs/voice');
const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const FISH_KEY = process.env.FISH_KEY;

// Yumina asli + kembarannya yang mirip
const VOICE_IDS = [
  "f93821dbcde1465ea30e92a14787170e",
  "59cb5987c7a44c9eb79bb9c8a341b5c8"
];

let player = createAudioPlayer();

client.once('ready', () => {
  console.log(`Yumina online! Login sebagai ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  const args = message.content.trim().split(/ +/);
  const cmd = args.shift().toLowerCase();

  if (cmd === '!join') {
    const vc = message.member?.voice.channel;
    if (!vc) return message.reply("Aa join voice dulu!");
    joinVoiceChannel({ channelId: vc.id, guildId: vc.guild.id, adapterCreator: vc.guild.voiceAdapterCreator });
    player = createAudioPlayer();
    const conn = getVoiceConnection(vc.guild.id);
    conn.subscribe(player);
    return message.reply("Yumina udah join! Coba `!ngomong halo touya`");
  }

  if (cmd === '!leave') {
    const conn = getVoiceConnection(message.guild.id);
    if (conn) conn.destroy();
    return message.reply("Yumina cabut dulu ya!");
  }

  if (cmd === '!ngomong') {
    const text = args.join(' ');
    if (!text) return message.reply("Mau ngomong apa?");
    const vc = message.member?.voice.channel;
    if (!vc) return message.reply("Join voice dulu aa!");

    let conn = getVoiceConnection(message.guild.id);
    if (!conn) {
      conn = joinVoiceChannel({ channelId: vc.id, guildId: vc.guild.id, adapterCreator: vc.guild.voiceAdapterCreator });
      conn.subscribe(player);
    }

    const loading = await message.reply(`Yumina lagi mikir: "${text}"...`);
    
    for (const voiceId of VOICE_IDS) {
      try {
        console.log(`Coba voice ${voiceId.slice(0,8)} model free...`);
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
        if (buffer.length < 1000) continue;

        fs.writeFileSync("yumina.mp3", buffer);
        const resource = createAudioResource("yumina.mp3");
        player.play(resource);
        await loading.edit(`Yumina: "${text}"`);
        return;

      } catch (e) {
        console.log("Gagal:", e.message);
      }
    }
    await loading.edit(`Masih gagal aa, coba lagi ya!`);
  }
});

client.login(DISCORD_TOKEN);
