const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection, createAudioPlayer, createAudioResource } = require('@discordjs/voice');
const fs = require('fs');
const YUMINA_ID = "f93821dbcde1465ea30e92a14787170e";
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates] });
let player = createAudioPlayer();
client.once('ready', () => console.log('Yumina online!'));
client.on('messageCreate', async (msg) => {
if(msg.author.bot || !msg.content.startsWith('!')) return;
const args = msg.content.slice(1).trim().split(/ +/);
const cmd = args.shift().toLowerCase();
const text = args.join(' ');
if(cmd === 'join') {
const vc = msg.member.voice.channel;
if(!vc) return msg.reply('masuk voice dulu Touya-sama!');
const conn = joinVoiceChannel({ channelId: vc.id, guildId: msg.guild.id, adapterCreator: msg.guild.voiceAdapterCreator });
conn.subscribe(player);
return msg.reply('Yumina datang Touya-sama! 💖');
}
if(cmd === 'ngomong') {
let conn = getVoiceConnection(msg.guild.id);
if(!conn) {
const vc = msg.member?.voice.channel;
if(!vc) return msg.reply('masuk voice dulu!');
conn = joinVoiceChannel({ channelId: vc.id, guildId: msg.guild.id, adapterCreator: msg.guild.voiceAdapterCreator });
conn.subscribe(player);
}
if(!text) return msg.reply('mau ngomong apa?');
try {
let res;
for(let i=0;i<4;i++){
res = await fetch("https://api.fish.audio/v1/tts", { method: "POST", headers: { "Authorization": `Bearer ${process.env.FISH_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: text, reference_id: YUMINA_ID, format: "mp3", mp3_bitrate: 128, normalize: true, latency: "balanced" }) });
console.log('FISH STATUS attempt', i, res.status);
if(res.status !== 503) break;
await new Promise(r => setTimeout(r, 3000));
}
if(!res.ok) { const t = await res.text(); console.log(t.slice(0,200)); return msg.reply('Fish lagi penuh (503), coba lagi 1 menit ya Touya-sama!'); }
const buffer = Buffer.from(await res.arrayBuffer());
fs.writeFileSync('yum.mp3', buffer);
player.play(createAudioResource('yum.mp3'));
return msg.reply(`Yumina: "${text}"`);
} catch(e) { console.log(e); return msg.reply('error: ' + e.message); }
}
if(cmd === 'leave') { const c = getVoiceConnection(msg.guild.id); if(c) c.destroy(); }
});
client.login(process.env.DISCORD_TOKEN);
