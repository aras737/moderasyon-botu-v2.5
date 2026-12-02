'use strict';

const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const { emoji, polish } = require('../utils/brand');
const antiBotLocks = new Set();
const joinWindows = new Map();
const raidAlertCooldowns = new Map();
const RAID_LIMIT = 8;
const RAID_WINDOW_MS = 10000;
const RAID_ALERT_COOLDOWN_MS = 60000;

function evaluateJoinBurst(previous, now) {
  const recent = previous.filter(time => now - time < RAID_WINDOW_MS);
  recent.push(now);
  return { times: recent, triggered: recent.length >= RAID_LIMIT };
}

async function notifyRaid(guild, client, count) {
  const message =
    emoji(client, 'yasaklandi', '🚨')+' **MARVEX ANTI-RAID • Toplu giriş algılandı**\n' +
    'Sunucu: ' + guild.name + '\n' +
    'Son ' + (RAID_WINDOW_MS / 1000) + ' saniyede ' + count + ' yeni üye katıldı.\n' +
    'Eşik: ' + RAID_LIMIT + ' katılım / ' + (RAID_WINDOW_MS / 1000) + ' saniye.\n' +
    'Durum: Olay kaydedildi ve yöneticilere bildirildi. Otomatik toplu atma uygulanmadı; yanlış pozitifleri önlemek için manuel inceleme gerekiyor.';

  const owner = await guild.fetchOwner().catch(() => null);
  const recipients = new Set([owner?.user]);
  if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
  for (const user of recipients) if (user) await user.send(message).catch(() => {});

  const logId = client.storage.get(guild.id, 'logKanal');
  const channel = logId ? await guild.channels.fetch(logId).catch(() => null) : null;
  if (channel?.isTextBased()) {
    await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
  }
}

async function detectRaid(member, client) {
  if (!client.storage.get(member.guild.id, 'guardAktif', false)) return;
  const now = Date.now();
  const previous = joinWindows.get(member.guild.id) || [];
  const result = evaluateJoinBurst(previous, now);
  joinWindows.set(member.guild.id, result.times);

  const cooldown = raidAlertCooldowns.get(member.guild.id) || 0;
  if (!result.triggered || cooldown > now) return;

  joinWindows.set(member.guild.id, []);
  raidAlertCooldowns.set(member.guild.id, now + RAID_ALERT_COOLDOWN_MS);
  await notifyRaid(member.guild, client, result.times.length);
}

async function antiBot(member, client) {
  const lockKey = member.guild.id + ':' + member.id;
  if (!member.user.bot || !client.storage.get(member.guild.id, 'antiBotAktif', false) || antiBotLocks.has(lockKey)) return;
  antiBotLocks.add(lockKey);
  try {
    const logs = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 8 }).catch(() => null);
    const entry = logs?.entries.find(row => row.target?.id === member.id && Date.now() - row.createdTimestamp < 15000);
    if (!entry?.executorId) return;

    const safeBots = client.storage.get(member.guild.id, 'guvenliBotlar', []);
    const safeUsers = client.storage.get(member.guild.id, 'guvenliKisiler', []);
    if (
      entry.executorId === member.guild.ownerId ||
      entry.executorId === process.env.BOT_OWNER_ID ||
      (Array.isArray(safeBots) && safeBots.includes(member.id)) ||
      (Array.isArray(safeUsers) && safeUsers.includes(entry.executorId))
    ) return;

    let result = 'Bot çıkarılamadı; MARVEX rol yetkisini kontrol et.';
    if (member.kickable) {
      try {
        await member.kick('MARVEX Anti-Bot: Yetkisiz bot ekleme');
        result = 'Eklenen bot sunucudan çıkarıldı.';
      } catch (error) {
        result = 'Bot çıkarma başarısız: ' + error.message;
      }
    }

    const owner = await member.guild.fetchOwner().catch(() => null);
    const recipients = new Set([owner?.user]);
    if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
    const message =
      emoji(client, 'yasaklandi', '🚨')+' **MARVEX ANTI-BOT**\n' +
      'Sunucu: ' + member.guild.name + '\n' +
      'Eklenen bot: ' + member.user.tag + ' (' + member.id + ')\n' +
      'Ekleyen: <@' + entry.executorId + '>\n' +
      'Sonuç: ' + result;

    for (const user of recipients) if (user) await user.send(message).catch(() => {});
    const logId = client.storage.get(member.guild.id, 'logKanal');
    const channel = logId ? await member.guild.channels.fetch(logId).catch(() => null) : null;
    if (channel?.isTextBased()) await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
  } finally {
    antiBotLocks.delete(lockKey);
  }
}

async function send(guild, client, kind, user) {
  const id = client.storage.get(guild.id, 'girisCikisKanal');
  if (!id) return;
  const channel = await guild.channels.fetch(id).catch(() => null);
  if (!channel?.isTextBased()) return;
  const e = new EmbedBuilder()
    .setColor(kind === 'join' ? 0x35B779 : 0xE05252)
    .setTitle(kind === 'join' ? emoji(client, 'cevrimici', '👋')+' Yeni üye katıldı' : emoji(client, 'cevrimdisi', '🚪')+' Üye ayrıldı')
    .setDescription('**Kullanıcı:** ' + user.tag + '\n**Kullanıcı ID:** ' + user.id + '\n**Hesap:** <t:' + Math.floor(user.createdTimestamp / 1000) + ':R>')
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .setTimestamp();
  await channel.send({ embeds: polish(client, [e]) }).catch(console.error);
}

async function assignAutoRole(member, client) {
  if (member.user.bot) return;
  const id = client.storage.get(member.guild.id, 'autoRoleId');
  if (!id) return;
  const role = await member.guild.roles.fetch(id).catch(() => null);
  if (!role) return;
  try {
    await member.roles.add(role, 'MARVEX otomatik rol');
  } catch (error) {
    console.error('[MARVEX] Otomatik rol verilemedi:', member.guild.id, member.id, error.message);
  }
}


async function sendWelcomeDM(member,client) {
 if(member.user.bot||!client.storage.get(member.guild.id,'welcomeDM',true)) return;
 const guild=member.guild;
 const e=new EmbedBuilder().setColor(0x58CDBB)
  .setAuthor({name:guild.name,iconURL:guild.iconURL({size:128})||undefined})
  .setTitle(emoji(client, 'cevrimici', '👋')+' Aramıza hoş geldin!')
  .setDescription('Merhaba **'+member.user.username+'**, **'+guild.name+'** topluluğuna katıldığın için mutluyuz.\n\nSunucu kanallarını keşfetmeyi ve kurallara göz atmayı unutma. Güzel vakit geçirmeni dileriz.')
  .addFields({name:'Üye numaran',value:String(guild.memberCount),inline:true},{name:'Discord hesabın',value:'<t:'+Math.floor(member.user.createdTimestamp/1000)+':R>',inline:true})
  .setThumbnail(guild.iconURL({size:256})||member.user.displayAvatarURL({size:256}))
  .setFooter({text:'MARVEX  •  COMMUNITY'}).setTimestamp();
 await member.send({embeds:polish(client,[e]),allowedMentions:{parse:[]}}).catch(()=>{});
}
async function notifyGuildJoin(guild,client) {
 const owner=await guild.fetchOwner().catch(()=>null); if(!owner)return;
 const e=new EmbedBuilder().setColor(0x202833)
  .setAuthor({name:'MARVEX  /  CONTROL CENTER',iconURL:client.user.displayAvatarURL()})
  .setTitle('MARVEX sunucuna katıldı')
  .setDescription('Kuruluma başlamak için **/panel** komutunu aç. Karşılama mesajı, hoş geldin DM’i, kayıt kanalı, güvenlik ve otomatik moderasyonu aynı ekrandan yönetebilirsin.')
  .addFields({name:'İlk adım',value:'Botun rolünü yönetilecek rollerin üzerine taşı ve gerekli kanal/rol izinlerini ver.'})
  .setFooter({text:guild.name+'  •  MARVEX'}).setTimestamp();
 await owner.send({embeds:polish(client,[e]),allowedMentions:{parse:[]}}).catch(()=>{});
}

module.exports = {
  join: async (member, client) => {
    await detectRaid(member, client);
    await antiBot(member, client);
    await assignAutoRole(member, client);
    await sendWelcomeDM(member, client);
    await send(member.guild, client, 'join', member.user);
  },
  leave: (member, client) => send(member.guild, client, 'leave', member.user),
  guildJoin: notifyGuildJoin,
  evaluateJoinBurst,
  RAID_LIMIT,
  RAID_WINDOW_MS
};
