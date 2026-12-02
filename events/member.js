'use strict';
const { EmbedBuilder, AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const { emoji, polish, COLORS } = require('../utils/brand');
const { punishExecutor } = require('./guard');
const logs = require('./logs');

const antiBotLocks = new Set();
const joinWindows = new Map();
const raidAlertCooldowns = new Map();
const RAID_LIMIT = 8;
const RAID_WINDOW_MS = 10000;
const RAID_ALERT_COOLDOWN_MS = 60000;
const YOUNG_LIMIT = 5;
const AUTO_ROLE_BLOCKED = [
  PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.BanMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.MentionEveryone,
  PermissionFlagsBits.ManageWebhooks
];

function evaluateJoinBurst(previous, now) {
  const recent = previous.filter(time => now - time < RAID_WINDOW_MS);
  recent.push(now);
  return { times: recent, triggered: recent.length >= RAID_LIMIT };
}
function isYoungAccount(createdTimestamp, now, minDays) {
  const days = Number(minDays) || 0;
  if (days <= 0 || !createdTimestamp) return false;
  return now - createdTimestamp < days * 86400000;
}
function agePolicy(storage, guildId) {
  const value = storage.get(guildId, 'minAccountDays', null);
  if (value === null || value === undefined || value === '') return { raid: 7, quarantine: 0 };
  const days = Number(value) || 0;
  return { raid: days, quarantine: days };
}
function accountDays(createdTimestamp, now) {
  if (!createdTimestamp) return null;
  return Math.max(0, Math.floor((now - createdTimestamp) / 86400000));
}
function blockedRole(role) {
  return !role || role.managed || role.id === role.guild?.id || AUTO_ROLE_BLOCKED.some(bit => role.permissions.has(bit));
}
async function notifyRaid(guild, client, count, youngCount) {
  const message = emoji(client, 'yasaklandi', '') + ' **MARVEX ANTI-RAID • Toplu giriş algılandı**\nSunucu: ' + guild.name + '\nSon ' + (RAID_WINDOW_MS / 1000) + ' saniyede ' + count + ' yeni üye katıldı.\nYeni hesap: ' + youngCount + '\nEşik: ' + RAID_LIMIT + ' katılım veya ' + YOUNG_LIMIT + ' yeni hesap / ' + (RAID_WINDOW_MS / 1000) + ' saniye.\nDurum: Olay kaydedildi. Otomatik toplu atma uygulanmadı.';
  const owner = await guild.fetchOwner().catch(() => null);
  const recipients = new Set([owner?.user]);
  if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
  for (const user of recipients) if (user) await user.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
  const logId = client.storage.get(guild.id, 'logKanal');
  const channel = logId ? await guild.channels.fetch(logId).catch(() => null) : null;
  if (channel?.isTextBased()) await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
}
async function detectRaid(member, client) {
  if (!client.storage.get(member.guild.id, 'guardAktif', false) || member.user.bot) return;
  const now = Date.now();
  const policy = agePolicy(client.storage, member.guild.id);
  const young = isYoungAccount(member.user.createdTimestamp, now, policy.raid);
  const previous = joinWindows.get(member.guild.id) || [];
  const recent = previous.filter(row => now - row.time < RAID_WINDOW_MS);
  recent.push({ time: now, young });
  joinWindows.set(member.guild.id, recent);
  const count = recent.length;
  const youngCount = recent.filter(row => row.young).length;
  const triggered = count >= RAID_LIMIT || youngCount >= YOUNG_LIMIT;
  const cooldown = raidAlertCooldowns.get(member.guild.id) || 0;
  if (!triggered || cooldown > now) return;
  joinWindows.set(member.guild.id, []);
  raidAlertCooldowns.set(member.guild.id, now + RAID_ALERT_COOLDOWN_MS);
  await notifyRaid(member.guild, client, count, youngCount);
}
async function antiBot(member, client) {
  const lockKey = member.guild.id + ':' + member.id;
  if (!member.user.bot || !client.storage.get(member.guild.id, 'antiBotAktif', false) || antiBotLocks.has(lockKey)) return;
  antiBotLocks.add(lockKey);
  try {
    const logsAudit = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 8 }).catch(() => null);
    const entry = logsAudit?.entries.find(row => row.target?.id === member.id && Date.now() - row.createdTimestamp < 60000);
    if (!entry?.executorId) return;
    const safeBots = client.storage.get(member.guild.id, 'guvenliBotlar', []);
    const safeUsers = client.storage.get(member.guild.id, 'guvenliKisiler', []);
    const trusted = entry.executorId === member.guild.ownerId || entry.executorId === process.env.BOT_OWNER_ID || entry.executorId === client.user?.id || (Array.isArray(safeBots) && safeBots.includes(member.id)) || (Array.isArray(safeUsers) && safeUsers.includes(entry.executorId));
    if (trusted) return;
    let result = 'Bot çıkarılamadı; MARVEX rol yetkisini kontrol et.';
    if (member.kickable && member.id !== client.user?.id) {
      try { await member.kick('MARVEX Anti-Bot: Yetkisiz bot ekleme'); result = 'Eklenen bot sunucudan çıkarıldı.'; }
      catch (error) { result = 'Bot çıkarma başarısız: ' + error.message; }
    }
    const actor = await punishExecutor(member.guild, entry.executorId, { mode: 'strip', reason: 'MARVEX Anti-Bot: yetkisiz bot ekledi.' });
    const owner = await member.guild.fetchOwner().catch(() => null);
    const recipients = new Set([owner?.user]);
    if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
    const message = emoji(client, 'yasaklandi', '') + ' **MARVEX ANTI-BOT**\nSunucu: ' + member.guild.name + '\nEklenen bot: ' + (member.user.tag || member.id) + ' (' + member.id + ')\nEkleyen: <@' + entry.executorId + '>\nBot: ' + result + '\nEkleyen hesap: ' + actor;
    for (const user of recipients) if (user) await user.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
    const logId = client.storage.get(member.guild.id, 'logKanal');
    const channel = logId ? await member.guild.channels.fetch(logId).catch(() => null) : null;
    if (channel?.isTextBased()) await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
  } finally { antiBotLocks.delete(lockKey); }
}
function canPost(channel, guild) {
  const me = guild.members?.me;
  return Boolean(channel?.isTextBased() && me && channel.permissionsFor(me)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]));
}
async function send(guild, client, kind, user) {
  const id = client.storage.get(guild.id, 'girisCikisKanal');
  if (!id || !user) return;
  const channel = await guild.channels.fetch(id).catch(() => null);
  if (!canPost(channel, guild)) {
    if (channel) console.error('[MARVEX] Karşılama kanalına yazılamıyor:', guild.id, id);
    return;
  }
  const tag = user.tag || user.username || user.id;
  const created = user.createdTimestamp ? '<t:' + Math.floor(user.createdTimestamp / 1000) + ':R>' : 'bilinmiyor';
  const e = new EmbedBuilder().setColor(kind === 'join' ? COLORS.success : COLORS.danger).setTitle((kind === 'join' ? emoji(client, 'cevrimici', '') : emoji(client, 'cevrimdisi', '')) + (kind === 'join' ? ' Yeni üye katıldı' : ' Üye ayrıldı')).setDescription('**Kullanıcı:** ' + tag + '\n**Kullanıcı ID:** ' + user.id + '\n**Hesap:** ' + created).setThumbnail(user.displayAvatarURL?.({ size: 256 }) || null).setTimestamp();
  await channel.send({ embeds: polish(client, [e]), allowedMentions: { parse: [] } }).catch(error => console.error('[MARVEX] Karşılama mesajı:', error.message));
}
async function assignAutoRole(member, client) {
  if (member.user.bot) return;
  const policy = agePolicy(client.storage, member.guild.id);
  const young = policy.quarantine > 0 && isYoungAccount(member.user.createdTimestamp, Date.now(), policy.quarantine);
  const quarantineId = young ? client.storage.get(member.guild.id, 'karantinaRol') : null;
  const id = quarantineId || client.storage.get(member.guild.id, 'autoRoleId');
  if (!id || (young && quarantineId && id === client.storage.get(member.guild.id, 'autoRoleId'))) return;
  const role = await member.guild.roles.fetch(id).catch(() => null);
  if (!role || blockedRole(role)) {
    if (role) console.error('[MARVEX] Otomatik rol yönetici yetkisi taşıyor, verilmedi:', member.guild.id, role.id);
    return;
  }
  const me = member.guild.members.me;
  if (!me || role.position >= me.roles.highest.position) {
    console.error('[MARVEX] Otomatik rol botun rolünün altında değil:', member.guild.id, role.id);
    return;
  }
  try { await member.roles.add(role, quarantineId ? 'MARVEX yeni hesap karantinası' : 'MARVEX otomatik rol'); }
  catch (error) { console.error('[MARVEX] Otomatik rol verilemedi:', member.guild.id, member.id, error.message); }
}
async function sendWelcomeDM(member, client) {
  if (member.user.bot || !client.storage.get(member.guild.id, 'welcomeDM', true)) return;
  const guild = member.guild;
  const e = new EmbedBuilder().setColor(COLORS.accent).setAuthor({ name: guild.name, iconURL: guild.iconURL({ size: 128 }) || undefined }).setTitle(emoji(client, 'cevrimici', '') + ' Aramıza hoş geldin!').setDescription('Merhaba **' + member.user.username + '**, **' + guild.name + '** topluluğuna katıldığın için mutluyuz.\n\nSunucu kanallarını keşfetmeyi ve kurallara göz atmayı unutma.').addFields({ name: 'Üye numaran', value: String(guild.memberCount), inline: true }, { name: 'Discord hesabın', value: '<t:' + Math.floor(member.user.createdTimestamp / 1000) + ':R>', inline: true }).setThumbnail(guild.iconURL({ size: 256 }) || member.user.displayAvatarURL({ size: 256 })).setFooter({ text: 'MARVEX  •  COMMUNITY' }).setTimestamp();
  await member.send({ embeds: polish(client, [e]), allowedMentions: { parse: [] } }).catch(() => {});
}
async function notifyGuildJoin(guild, client) {
  const owner = await guild.fetchOwner().catch(() => null);
  if (!owner) return;
  const e = new EmbedBuilder().setColor(COLORS.dark).setAuthor({ name: 'MARVEX  /  CONTROL CENTER', iconURL: client.user.displayAvatarURL() }).setTitle('MARVEX sunucuna katıldı').setDescription('Kuruluma başlamak için **/panel** komutunu aç. Karşılama mesajı, hoş geldin DM’i, kayıt kanalı, güvenlik ve otomatik moderasyonu aynı ekrandan yönetebilirsin.').addFields({ name: 'İlk adım', value: 'Botun rolünü yönetilecek rollerin üzerine taşı ve gerekli kanal/rol izinlerini ver.' }, { name: 'Kalıcı kayıt', value: 'Ayar, XP ve sicil için PostgreSQL bağlantısı (`DATABASE_URL`) tanımlanmalıdır. Ücretsiz Render diski kalıcı değildir.' }).setFooter({ text: guild.name + '  •  MARVEX' }).setTimestamp();
  await owner.send({ embeds: polish(client, [e]), allowedMentions: { parse: [] } }).catch(() => {});
}
async function safeStep(name, step) {
  try { await step(); }
  catch (error) { console.error('[MARVEX] Katılma adımı başarısız (' + name + '):', error?.message || error); }
}
module.exports = {
  join: async (member, client) => {
    await safeStep('raid', () => detectRaid(member, client));
    await safeStep('antiBot', () => antiBot(member, client));
    await safeStep('autoRole', () => assignAutoRole(member, client));
    await safeStep('welcomeDM', () => sendWelcomeDM(member, client));
    await safeStep('joinMessage', () => send(member.guild, client, 'join', member.user));
    await safeStep('joinLog', () => {
      const days = accountDays(member.user.createdTimestamp, Date.now());
      return logs.emit(member.guild, client, 'Üye katıldı', (member.user.tag || member.user.id) + '\n`' + member.user.id + '`' + (days == null ? '' : '\nHesap yaşı: ' + days + ' gün'), 'success');
    });
  },
  leave: async (member, client) => {
    await safeStep('leaveMessage', () => send(member.guild, client, 'leave', member.user));
    await safeStep('leaveLog', () => logs.emit(member.guild, client, 'Üye ayrıldı', (member.user?.tag || member.user?.id || 'bilinmeyen') + '\n`' + (member.id || member.user?.id || '?') + '`', 'danger'));
  },
  guildJoin: notifyGuildJoin,
  evaluateJoinBurst,
  isYoungAccount,
  agePolicy,
  blockedRole,
  RAID_LIMIT,
  RAID_WINDOW_MS,
  YOUNG_LIMIT
};
