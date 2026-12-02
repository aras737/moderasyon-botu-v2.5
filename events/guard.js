'use strict';

const { AuditLogEvent } = require('discord.js');

// Thresholds are per action, not a combined counter. This prevents five unrelated,
// legitimate moderation actions from being treated as one nuke attack.
const ACTION_RULES = new Map([
  [AuditLogEvent.ChannelDelete, { label: 'Kanal silme', limit: 3, windowMs: 15000 }],
  [AuditLogEvent.RoleDelete, { label: 'Rol silme', limit: 3, windowMs: 15000 }],
  [AuditLogEvent.WebhookDelete, { label: 'Webhook silme', limit: 4, windowMs: 15000 }],
  [AuditLogEvent.WebhookCreate, { label: 'Webhook oluşturma', limit: 4, windowMs: 15000 }],
  [AuditLogEvent.RoleUpdate, { label: 'Rol değiştirme', limit: 4, windowMs: 15000 }],
  [AuditLogEvent.ChannelUpdate, { label: 'Kanal değiştirme', limit: 5, windowMs: 15000 }],
  [AuditLogEvent.ChannelCreate, { label: 'Kanal oluşturma', limit: 5, windowMs: 10000 }],
  [AuditLogEvent.RoleCreate, { label: 'Rol oluşturma', limit: 5, windowMs: 10000 }],
  [AuditLogEvent.MemberBanAdd, { label: 'Üye yasaklama', limit: 5, windowMs: 15000 }],
  [AuditLogEvent.MemberKick, { label: 'Üye atma', limit: 5, windowMs: 15000 }],
  [AuditLogEvent.EmojiDelete, { label: 'Emoji silme', limit: 3, windowMs: 10000 }],
  [AuditLogEvent.StickerDelete, { label: 'Çıkartma silme', limit: 3, windowMs: 10000 }],
  [AuditLogEvent.MessageBulkDelete, { label: 'Toplu mesaj silme', limit: 3, windowMs: 10000 }]
]);

const windows = new Map();
const cooldowns = new Map();
const seenEntries = new Map();

function evaluateBurst(previous, now, rule) {
  const recent = previous.filter(time => now - time < rule.windowMs);
  recent.push(now);
  return { times: recent, triggered: recent.length >= rule.limit };
}

async function isTrusted(guild, client, executorId) {
  if ([guild.ownerId, client.user?.id, process.env.BOT_OWNER_ID].filter(Boolean).includes(executorId)) return true;
  const safe = client.storage.get(guild.id, 'guvenliKisiler', []);
  if(Array.isArray(safe)&&safe.includes(executorId))return true;
  const safeRoles=client.storage.get(guild.id,'guvenliRoller',[]);
  if(!Array.isArray(safeRoles)||!safeRoles.length)return false;
  const member=guild.members.cache.get(executorId)||await guild.members.fetch(executorId).catch(()=>null);
  return !!member&&member.roles.cache.some(role=>safeRoles.includes(role.id));
}

async function notify(guild, client, message) {
  const owner = await guild.fetchOwner().catch(() => null);
  const recipients = new Set([owner?.user]);
  if (process.env.BOT_OWNER_ID) recipients.add(await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null));
  for (const user of recipients) if (user) await user.send(message).catch(() => {});
  const id = client.storage.get(guild.id, 'logKanal');
  const channel = id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (channel?.isTextBased()) await channel.send({ content: message, allowedMentions: { parse: [] } }).catch(() => {});
}

async function audit(entry, guild, client) {
  if (!client.storage.get(guild.id, 'guardAktif', false)) return;
  const rule = ACTION_RULES.get(entry.action);
  if (!rule || !entry.executorId || await isTrusted(guild, client, entry.executorId)) return;

  const now = Date.now();
  if (windows.size > 5000) for (const [k, times] of windows) if (!times.length || now - times[times.length - 1] > 60000) windows.delete(k);
  if (cooldowns.size > 5000) for (const [k, until] of cooldowns) if (until <= now) cooldowns.delete(k);
  // Discord may deliver the same audit entry through retries; process it only once.
  if (entry.id && seenEntries.has(entry.id)) return;
  if (entry.id) {
    seenEntries.set(entry.id, now);
    if (seenEntries.size > 2000) {
      for (const [id, timestamp] of seenEntries) if (now - timestamp > 60000) seenEntries.delete(id);
    }
  }

  const key = [guild.id, entry.executorId, entry.action].join(':');
  if ((cooldowns.get(key) || 0) > now) return;

  const result = evaluateBurst(windows.get(key) || [], now, rule);
  windows.set(key, result.times);
  if (!result.triggered) return;

  windows.delete(key);
  cooldowns.set(key, now + 60000);

  const member = await guild.members.fetch(entry.executorId).catch(() => null);
  let outcome = 'İşlemi yapan kişi sunucuda bulunamadı; otomatik ceza uygulanmadı.';
  if (member) {
    if (member.id === guild.ownerId) {
      outcome = 'Sunucu sahibi olduğu için işlem uygulanmadı.';
    } else if (!member.bannable) {
      outcome = 'Üye yasaklanamadı. MARVEX rolünün Ban Members yetkisini ve rol sırasını kontrol et.';
    } else {
      try {
        await member.ban({ reason: 'MARVEX Guard: ' + rule.label + ' eşiği aşıldı (' + rule.limit + '/' + (rule.windowMs / 1000) + ' sn).' });
        outcome = 'Şüpheli yetkili sunucudan yasaklandı.';
      } catch (error) {
        outcome = 'Yasaklama başarısız: ' + error.message;
      }
    }
  }

  await notify(
    guild,
    client,
    '🚨 **MARVEX GUARD • Şüpheli işlem dizisi**\n' +
    'Sunucu: ' + guild.name + '\n' +
    'Yetkili: <@' + entry.executorId + '> (' + entry.executorId + ')\n' +
    'İşlem: ' + rule.label + '\n' +
    'Eşik: ' + rule.limit + ' işlem / ' + (rule.windowMs / 1000) + ' saniye\n' +
    'Sonuç: ' + outcome + '\n' +
    'Not: Geri yükleme yalnızca kayıtlı yedekte bulunan ve Discord API ile yeniden oluşturulabilen öğeleri kapsar.'
  );
}

module.exports = { audit, ACTION_RULES, evaluateBurst };
