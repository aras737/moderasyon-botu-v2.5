'use strict';
const { AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const backup = require('../services/sunucuYedek');

const DANGEROUS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.MentionEveryone
].map(bit => BigInt(bit));

const ACTION_RULES = new Map([
  [AuditLogEvent.ChannelDelete, { label: 'Kanal silme', limit: 3, windowMs: 15000, mode: 'ban' }],
  [AuditLogEvent.RoleDelete, { label: 'Rol silme', limit: 3, windowMs: 15000, mode: 'ban' }],
  [AuditLogEvent.WebhookDelete, { label: 'Webhook silme', limit: 4, windowMs: 15000, mode: 'ban' }],
  [AuditLogEvent.WebhookCreate, { label: 'Webhook oluşturma', limit: 2, windowMs: 20000, mode: 'ban' }],
  [AuditLogEvent.RoleUpdate, { label: 'Rol değiştirme', limit: 4, windowMs: 15000, mode: 'strip' }],
  [AuditLogEvent.ChannelUpdate, { label: 'Kanal değiştirme', limit: 5, windowMs: 15000, mode: 'strip' }],
  [AuditLogEvent.ChannelCreate, { label: 'Kanal oluşturma', limit: 6, windowMs: 10000, mode: 'strip' }],
  [AuditLogEvent.RoleCreate, { label: 'Rol oluşturma', limit: 5, windowMs: 10000, mode: 'strip' }],
  [AuditLogEvent.MemberBanAdd, { label: 'Üye yasaklama', limit: 5, windowMs: 15000, mode: 'ban' }],
  [AuditLogEvent.MemberKick, { label: 'Üye atma', limit: 5, windowMs: 15000, mode: 'ban' }],
  [AuditLogEvent.MemberRoleUpdate, { label: 'Üye rolü değiştirme', limit: 4, windowMs: 15000, mode: 'strip' }],
  [AuditLogEvent.BotAdd, { label: 'Bot ekleme', limit: 1, windowMs: 60000, mode: 'strip' }],
  [AuditLogEvent.EmojiDelete, { label: 'Emoji silme', limit: 4, windowMs: 10000, mode: 'strip' }],
  [AuditLogEvent.StickerDelete, { label: 'Çıkartma silme', limit: 4, windowMs: 10000, mode: 'strip' }],
  [AuditLogEvent.MessageBulkDelete, { label: 'Toplu mesaj silme', limit: 3, windowMs: 10000, mode: 'strip' }]
]);

const windows = new Map();
const cooldowns = new Map();
const seenEntries = new Map();
const trustedAlerts = new Map();

function toBits(value) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
  if (value && typeof value === 'object' && value.bitfield != null) return toBits(value.bitfield);
  return null;
}
function dangerousAdded(oldValue, newValue) {
  const next = toBits(newValue);
  if (next == null) return [];
  const previous = toBits(oldValue) || 0n;
  const added = next & ~previous;
  return DANGEROUS.filter(bit => (added & bit) === bit);
}
function analyzeEntry(entry) {
  const action = entry?.action;
  const rule = ACTION_RULES.get(action);
  const changes = Array.isArray(entry?.changes) ? entry.changes : [];
  if (!rule) return { track: false };
  if (action === AuditLogEvent.RoleUpdate) {
    const permissionChange = changes.find(change => change.key === 'permissions' || change.key === 'permission');
    if (permissionChange && dangerousAdded(permissionChange.old, permissionChange.new).length) {
      return { track: true, immediate: true, mode: 'strip', rule: { label: 'Yönetici yetkisi verme', limit: 1, windowMs: 60000, mode: 'strip' } };
    }
    if (!changes.some(change => ['permissions', 'permission', 'name'].includes(change.key))) return { track: false };
  }
  if (action === AuditLogEvent.ChannelUpdate && !changes.some(change => ['permission_overwrites', 'permissions', 'name', 'type'].includes(change.key))) return { track: false };
  if (action === AuditLogEvent.MemberRoleUpdate) {
    const added = changes.filter(change => change.key === '$add').flatMap(change => Array.isArray(change.new) ? change.new : []);
    return { track: true, immediate: false, roleIds: added.map(role => role.id).filter(Boolean), rule };
  }
  if (action === AuditLogEvent.BotAdd) return { track: true, immediate: true, mode: 'strip', rule };
  return { track: true, immediate: false, rule };
}
function evaluateBurst(previous, now, rule) {
  const recent = previous.filter(time => now - time < rule.windowMs);
  recent.push(now);
  return { times: recent, triggered: recent.length >= rule.limit };
}
async function isTrusted(guild, client, executorId) {
  if ([guild.ownerId, client.user?.id, process.env.BOT_OWNER_ID].filter(Boolean).includes(executorId)) return true;
  const safe = client.storage.get(guild.id, 'guvenliKisiler', []);
  if (Array.isArray(safe) && safe.includes(executorId)) return true;
  const safeRoles = client.storage.get(guild.id, 'guvenliRoller', []);
  if (!Array.isArray(safeRoles) || !safeRoles.length) return false;
  const member = guild.members.cache.get(executorId) || await guild.members.fetch(executorId).catch(() => null);
  return Boolean(member && member.roles.cache.some(role => safeRoles.includes(role.id)));
}
async function notify(guild, client, message) {
  const owner = await guild.fetchOwner().catch(() => null);
  const recipients = new Set([owner?.user]);
  if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
  for (const user of recipients) if (user) await user.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
  const id = client.storage.get(guild.id, 'logKanal');
  const channel = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (channel?.isTextBased()) await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
}
async function stripRoles(member, me) {
  if (!member || !me) return false;
  const removable = member.roles.cache.filter(role => role.id !== member.guild.id && !role.managed && role.position < me.roles.highest.position);
  if (!removable.size) return false;
  await member.roles.remove([...removable.keys()], 'MARVEX Guard');
  return true;
}
async function punishExecutor(guild, executorId, { mode, reason }) {
  const member = await guild.members.fetch(executorId).catch(() => null);
  if (!member) return 'İşlemi yapan kişi sunucuda bulunamadı; otomatik ceza uygulanmadı.';
  if (member.id === guild.ownerId) return 'Sunucu sahibi olduğu için işlem uygulanmadı.';
  const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (mode === 'strip') {
    try { if (await stripRoles(member, me)) return 'Şüpheli yetkilinin yönetilebilir rolleri alındı.'; }
    catch (error) { return 'Rol alma başarısız: ' + error.message; }
    if (member.moderatable && me?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      try { await member.timeout(10 * 60 * 1000, reason); return 'Roller alınamadı; 10 dakika zaman aşımı uygulandı.'; }
      catch (error) { return 'Zaman aşımı başarısız: ' + error.message; }
    }
    return 'Rol alınamadı. MARVEX rol sırasını ve Üyeleri Yönet yetkisini kontrol et.';
  }
  if (!member.bannable) return 'Üye yasaklanamadı. MARVEX rolünün Ban Members yetkisini ve rol sırasını kontrol et.';
  try { await member.ban({ reason }); return 'Şüpheli yetkili sunucudan yasaklandı.'; }
  catch (error) { return 'Yasaklama başarısız: ' + error.message; }
}
async function cleanupTarget(entry, guild) {
  if (entry.action === AuditLogEvent.WebhookCreate && entry.targetId) {
    const hooks = await guild.fetchWebhooks().catch(() => null);
    const hook = hooks?.get(entry.targetId);
    if (hook) await hook.delete('MARVEX Guard: yetkisiz webhook').catch(() => {});
  }
  if (entry.action === AuditLogEvent.BotAdd && entry.targetId) {
    const botMember = await guild.members.fetch(entry.targetId).catch(() => null);
    if (botMember?.user?.bot && botMember.kickable && botMember.id !== guild.client?.user?.id) await botMember.kick('MARVEX Guard: yetkisiz bot').catch(() => {});
  }
}
async function audit(entry, guild, client) {
  if (!client.storage.get(guild.id, 'guardAktif', false)) return;
  if (entry.action === AuditLogEvent.BotAdd && client.storage.get(guild.id, 'antiBotAktif', false)) return;
  let analysis = analyzeEntry(entry);
  if (!analysis.track || !entry.executorId) return;
  if (analysis.roleIds?.length) {
    for (const roleId of analysis.roleIds) {
      const role = guild.roles.cache.get(roleId) || await guild.roles.fetch(roleId).catch(() => null);
      if (role && DANGEROUS.some(bit => (BigInt(role.permissions.bitfield) & bit) === bit)) {
        analysis = { track: true, immediate: true, mode: 'strip', rule: { label: 'Tehlikeli rol verme', limit: 1, windowMs: 60000, mode: 'strip' } };
        break;
      }
    }
  }
  const now = Date.now();
  if (entry.id && seenEntries.has(entry.id)) return;
  if (entry.id) {
    seenEntries.set(entry.id, now);
    if (seenEntries.size > 2000) for (const [id, timestamp] of seenEntries) if (now - timestamp > 60000) seenEntries.delete(id);
  }
  if (windows.size > 5000) for (const [key, times] of windows) if (!times.length || now - times[times.length - 1] > 60000) windows.delete(key);
  if (cooldowns.size > 5000) for (const [key, until] of cooldowns) if (until <= now) cooldowns.delete(key);
  const rule = analysis.immediate ? { ...analysis.rule, limit: 1 } : analysis.rule;
  const key = [guild.id, entry.executorId, entry.action, analysis.immediate ? 'now' : 'burst'].join(':');
  const result = evaluateBurst(windows.get(key) || [], now, rule);
  windows.set(key, result.times);
  const trusted = await isTrusted(guild, client, entry.executorId);
  if (trusted) {
    const times = windows.get(key) || [];
    const index = times.lastIndexOf(now);
    if (index >= 0) times.splice(index, 1);
    if (!times.length) windows.delete(key);
    if (!analysis.immediate) return;
    const alertKey = guild.id + ':' + entry.executorId;
    if ((trustedAlerts.get(alertKey) || 0) > now) return;
    trustedAlerts.set(alertKey, now + 10 * 60 * 1000);
    await backup.freeze(guild.id).catch(() => {});
    await notify(guild, client, '⚠️ **MARVEX GUARD • Güvenli hesap kritik yetki değiştirdi**\nSunucu: ' + guild.name + '\nYetkili: <@' + entry.executorId + '>\nİşlem: ' + analysis.rule.label + '\nCeza uygulanmadı. Bu hesap ele geçirildiyse güvenli listeden çıkar.');
    return;
  }
  if ((cooldowns.get(key) || 0) > now) return;
  if (!result.triggered) return;
  windows.delete(key);
  cooldowns.set(key, now + 60000);
  await backup.freeze(guild.id).catch(() => {});
  const reason = 'MARVEX Guard: ' + rule.label + ' eşiği aşıldı (' + rule.limit + '/' + (rule.windowMs / 1000) + ' sn).';
  const outcome = await punishExecutor(guild, entry.executorId, { mode: analysis.mode || rule.mode || 'ban', reason });
  await cleanupTarget(entry, guild);
  await notify(guild, client, '🚨 **MARVEX GUARD • Şüpheli işlem dizisi**\nSunucu: ' + guild.name + '\nYetkili: <@' + entry.executorId + '> (' + entry.executorId + ')\nİşlem: ' + rule.label + '\nEşik: ' + rule.limit + ' işlem / ' + (rule.windowMs / 1000) + ' saniye\nSonuç: ' + outcome + '\nOtomatik yedek 30 dakika donduruldu; son güvenli yedek korunuyor.');
}
module.exports = { audit, ACTION_RULES, evaluateBurst, analyzeEntry, dangerousAdded, punishExecutor };
