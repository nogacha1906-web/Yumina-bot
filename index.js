const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, getVoiceConnection } = require('@discordjs/voice');
const fetch = require('node-fetch');
const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates]
});

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const FISH_KEY = process.env.FISH_KEY;
const YUMINA_ID = "f93821dbcde1465ea30e92a14787170e";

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
    if (!text) return message.reply("Mau ngomong apa? Contoh: `!ngomong halo touya`");
    
    const vc = message.member?.voice.channel;
    if (!vc) return message.reply("Join voice dulu aa!");

    let conn = getVoiceConnection(message.guild.id);
    if (!conn) {
      conn = joinVoiceChannel({ channelId: vc.id, guildId: vc.guild.id, adapterCreator: vc.guild.voiceAdapterCreator });
      conn.subscribe(player);
    }

    const loading = await message.reply(`Yumina lagi mikir: "${text}"...`);
    
    // Retry 4x kalau 503
    for (let i = 1; i <= 4; i++) {
      try {
        console.log(`Coba Fish ke-${i}...`);
        const res = await fetch("https://api.fish.audio/v1/tts", {
          method: "POST",
          headers: { "Authorization": `Bearer ${FISH_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text,
            reference_id: YUMINA_ID,
            format: "mp3",
            mp3_bitrate: 128,
            latency: "normal"
          })
        });

        if (res.status === 503) {
          console.log(`Fish penuh, coba lagi ${i}/4...`);
          await new Promise(r => setTimeout(r, 3000 * i));
          continue;
        }

        if (!res.ok) {
          const errText = await res.text();
          console.log("Fish Error:", res.status, errText);
          throw new Error(`Fish ${res.status}: ${errText.slice(0,100)}`);
        }

        const buffer = await res.buffer();
        if (buffer.length < 1000) throw new Error("Suara kosong");

        fs.writeFileSync("yumina.mp3", buffer);
        const resource = createAudioResource("yumina.mp3");
        player.play(resource);
        await loading.edit(`Yumina: "${text}"`);
        return;

      } catch (e) {
        console.log("Gagal percobaan", i, e.message);
        if (i === 4) {
          await loading.edit(`Fish lagi penuh banget (503) aa, coba lagi 1 menit ya. Di web bisa karena beda jalur sama bot.`);
        }
      }
    }
  }
});

client.login(DISCORD_TOKEN);
