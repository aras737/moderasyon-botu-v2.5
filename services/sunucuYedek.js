'use strict';
const crypto = require('node:crypto');
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const storage = require('./storage');

const DANGEROUS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.MentionEveryone
].reduce((sum, bit) => sum | BigInt(bit), 0n);
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function bitfield(value) {
  try { return BigInt(value); }
  catch { return 0n; }
}
function checksum(snapshot) {
  const body = JSON.stringify({ guildId: snapshot.guildId, roles: snapshot.roles, channels: snapshot.channels });
  return crypto.createHash('sha256').update(body).digest('hex');
}
function snapshotMac(snapshot) {
  const secret = process.env.MARVEX_BACKUP_SECRET;
  if (!secret) return null;
  const body = JSON.stringify({ guildId: snapshot.guildId, roles: snapshot.roles, channels: snapshot.channels });
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}
function verifySnapshot(snapshot, guildId) {
  if (!snapshot || typeof snapshot !== 'object') return { ok: false, reason: 'Yedek bulunamadı.' };
  if (snapshot.guildId !== guildId) return { ok: false, reason: 'Yedek bu sunucuya ait değil. Yanlış sunucu yedeği uygulanmadı.' };
  if (!Array.isArray(snapshot.roles) || !Array.isArray(snapshot.channels)) return { ok: false, reason: 'Yedek biçimi bozuk.' };
  if (snapshot.trusted === false) return { ok: false, reason: 'Bu yedek şüpheli küçülme nedeniyle karantinada. Geri yüklenmedi.' };
  if (!snapshot.checksum || snapshot.checksum !== checksum(snapshot)) return { ok: false, reason: 'Yedek bütünlüğü doğrulanamadı. Değiştirilmiş yedek uygulanmadı.' };
  const expectedMac = snapshotMac(snapshot);
  if (expectedMac && snapshot.mac !== expectedMac) return { ok: false, reason: 'Yedek imzası doğrulanamadı. MARVEX_BACKUP_SECRET değişmiş olabilir; yedek uygulanmadı.' };
  if (!Number.isFinite(snapshot.createdAt) || Date.now() - snapshot.createdAt > MAX_AGE_MS) return { ok: false, reason: 'Yedek 7 günden eski; otomatik kurtarma güvenlik için durduruldu.' };
  return { ok: true };
}
function isShrink(previous, next) {
  const roles = previous?.roles?.length || 0;
  const channels = previous?.channels?.length || 0;
  if (roles < 4 && channels < 4) return false;
  return (roles > 0 && next.roles.length < roles * 0.6) || (channels > 0 && next.channels.length < channels * 0.6);
}
function overwritePayload(guild, _channel, snapshot, roleMap) {
  const result = [];
  for (const item of snapshot.permissionOverwrites || []) {
    let id = item.id;
    if (roleMap.has(id)) id = roleMap.get(id);
    else if (id !== guild.id && !guild.roles.cache.has(id) && !guild.members.cache.has(id)) continue;
    try {
      let allow = BigInt(item.allow);
      const deny = BigInt(item.deny);
      if (id === guild.id) allow &= ~DANGEROUS;
      result.push({ id, type: item.type, allow, deny });
    } catch { /* bozuk izin satırı atlanır */ }
  }
  return result;
}
function listSnapshots(guildId) {
  const latest = storage.get(guildId, 'latestBackup', null);
  const history = storage.get(guildId, 'backupHistory', []);
  const seen = new Set();
  const all = [];
  for (const snap of [latest, ...(Array.isArray(history) ? history : [])]) {
    if (!snap?.id || seen.has(snap.id)) continue;
    seen.add(snap.id);
    all.push(snap);
  }
  return all;
}
function listRestorable(guildId) {
  return listSnapshots(guildId).filter(snap => verifySnapshot(snap, guildId).ok).sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
}
function latestTrusted(guildId) { return listRestorable(guildId)[0] || null; }
function pushHistory(guildId, snapshot) {
  const history = listSnapshots(guildId).filter(snap => snap.id !== snapshot.id);
  history.push(snapshot);
  const trusted = history.filter(snap => snap.trusted !== false).slice(-6);
  const quarantined = history.filter(snap => snap.trusted === false).slice(-2);
  return storage.set(guildId, 'backupHistory', trusted.concat(quarantined));
}
function mapRole(role) {
  return {
    id: role.id, name: role.name, color: role.color, hoist: role.hoist, mentionable: role.mentionable,
    permissions: bitfield(role.permissions?.bitfield ?? role.permissions).toString(), position: role.position
  };
}
function mapChannel(channel) {
  return {
    id: channel.id, name: channel.name, type: channel.type, parentId: channel.parentId, parentName: channel.parent?.name || null,
    position: channel.position, topic: channel.topic, nsfw: channel.nsfw, rateLimitPerUser: channel.rateLimitPerUser,
    bitrate: channel.bitrate, userLimit: channel.userLimit,
    permissionOverwrites: channel.permissionOverwrites?.cache
      ? [...channel.permissionOverwrites.cache.values()].map(item => ({ id: item.id, type: item.type, allow: item.allow.bitfield.toString(), deny: item.deny.bitfield.toString() }))
      : []
  };
}
async function create(guild, options = {}) {
  const source = options.source === 'auto' ? 'auto' : 'manual';
  const frozenUntil = Number(storage.get(guild.id, 'backupFrozenUntil', 0) || 0);
  if (source === 'auto' && frozenUntil > Date.now()) {
    const current = latestTrusted(guild.id);
    return { skipped: true, reason: 'frozen', id: current?.id || null, roles: current?.roles || [], channels: current?.channels || [] };
  }
  const [roles, channels] = await Promise.all([guild.roles.fetch(), guild.channels.fetch()]);
  const snapshot = {
    id: crypto.randomBytes(8).toString('hex'),
    guildId: guild.id,
    createdAt: Date.now(),
    trusted: true,
    source,
    roles: [...roles.values()].filter(role => role && role.id !== guild.id && !role.managed).map(mapRole).sort((a, b) => a.id.localeCompare(b.id)),
    channels: [...channels.values()].filter(Boolean).map(mapChannel).sort((a, b) => a.id.localeCompare(b.id))
  };
  snapshot.checksum = checksum(snapshot);
  const mac = snapshotMac(snapshot);
  if (mac) snapshot.mac = mac;
  const previous = storage.get(guild.id, 'latestBackup', null);
  if (source === 'auto' && previous && verifySnapshot(previous, guild.id).ok && isShrink(previous, snapshot)) {
    snapshot.trusted = false;
    await pushHistory(guild.id, snapshot);
    return { ...snapshot, quarantined: true };
  }
  await pushHistory(guild.id, snapshot);
  await storage.set(guild.id, 'latestBackup', snapshot);
  return snapshot;
}
function freeze(guildId, ms = 30 * 60 * 1000) {
  return storage.set(guildId, 'backupFrozenUntil', Date.now() + ms);
}
function issueConfirmation(guildId, actorId, snapshotId) {
  const token = crypto.randomBytes(8).toString('hex');
  const pending = { actorId, snapshotId, token, expires: Date.now() + 5 * 60 * 1000 };
  return storage.set(guildId, 'pendingRestore', pending).then(() => pending);
}
function findSnapshot(guildId, snapshotId) {
  return listSnapshots(guildId).find(snap => snap.id === snapshotId) || null;
}
async function restore(guild, options = {}) {
  if (!options.actorId || !options.token) throw new Error('Geri yükleme onaysız çağrılamaz.');
  if (options.actorId !== guild.ownerId && options.actorId !== process.env.BOT_OWNER_ID) throw new Error('Geri yükleme yalnızca sunucu sahibi tarafından yapılabilir.');
  const pending = storage.get(guild.id, 'pendingRestore', null);
  if (!pending || pending.token !== options.token || pending.actorId !== options.actorId || pending.expires < Date.now()) {
    throw new Error('Geri yükleme onayı geçersiz veya süresi dolmuş.');
  }
  const snapshot = findSnapshot(guild.id, pending.snapshotId);
  const check = verifySnapshot(snapshot, guild.id);
  if (!check.ok) throw new Error(check.reason);
  await storage.set(guild.id, 'pendingRestore', null);
  const me = guild.members.me || await guild.members.fetchMe();
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles) || !me.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('MARVEX rolünde Rolleri Yönet ve Kanalları Yönet izinleri gerekli.');
  }
  const report = { roles: 0, channels: 0, updatedRoles: 0, updatedChannels: 0, errors: [] };
  const roleMap = new Map([[guild.id, guild.id]]);
  const categoryMap = new Map();
  let currentRoles = await guild.roles.fetch();
  for (const role of snapshot.roles) {
    try {
      let found = currentRoles.get(role.id) || null;
      const byId = Boolean(found);
      if (!found) {
        const hits = [...currentRoles.values()].filter(item => item.name === role.name && !item.managed && item.id !== guild.id);
        if (hits.length > 1) { report.errors.push('Rol ' + role.name + ' birden fazla eşleşti; yanlış role izin uygulanmadı.'); continue; }
        found = hits[0] || null;
      }
      let permissions = bitfield(role.permissions);
      if (found && !byId) permissions = (permissions & ~DANGEROUS) | (permissions & DANGEROUS & bitfield(found.permissions.bitfield));
      const payload = { name: role.name, color: role.color, hoist: role.hoist, mentionable: role.mentionable, permissions, reason: 'MARVEX güvenli yedek kurtarma' };
      if (found) {
        if (found.managed || found.id === guild.id) continue;
        await found.edit(payload);
        report.updatedRoles++;
      } else {
        found = await guild.roles.create(payload);
        report.roles++;
      }
      roleMap.set(role.id, found.id);
    } catch (error) { report.errors.push('Rol ' + role.name + ': ' + error.message); }
  }
  const current = await guild.channels.fetch();
  const categories = snapshot.channels.filter(channel => channel.type === ChannelType.GuildCategory);
  const rest = snapshot.channels.filter(channel => channel.type !== ChannelType.GuildCategory);
  for (const channel of categories) await applyChannel(guild, current, channel, roleMap, categoryMap, report, null);
  for (const channel of rest) await applyChannel(guild, current, channel, roleMap, categoryMap, report, channel.parentId && categoryMap.has(channel.parentId) ? categoryMap.get(channel.parentId) : null);
  return report;
}
async function applyChannel(guild, current, channel, roleMap, categoryMap, report, parent) {
  try {
    let found = current.get(channel.id) || null;
    if (!found) {
      const hits = [...current.values()].filter(item => item && item.name === channel.name && item.type === channel.type);
      if (hits.length > 1) { report.errors.push('Kanal ' + channel.name + ' birden fazla eşleşti; yanlış kanala yedek uygulanmadı.'); return; }
      found = hits[0] || null;
    }
    const opts = { name: channel.name, position: channel.position, permissionOverwrites: overwritePayload(guild, found, channel, roleMap), reason: 'MARVEX yedek kurtarma' };
    if (channel.topic !== undefined) opts.topic = channel.topic;
    if (channel.nsfw !== undefined) opts.nsfw = channel.nsfw;
    if (channel.rateLimitPerUser !== undefined) opts.rateLimitPerUser = channel.rateLimitPerUser;
    if (channel.bitrate !== undefined && channel.bitrate !== null) opts.bitrate = channel.bitrate;
    if (channel.userLimit !== undefined && channel.userLimit !== null) opts.userLimit = channel.userLimit;
    if (parent) opts.parent = parent;
    if (found) { await found.edit(opts); report.updatedChannels++; }
    else { found = await guild.channels.create({ ...opts, type: channel.type }); report.channels++; }
    if (channel.type === ChannelType.GuildCategory && found) categoryMap.set(channel.id, found.id);
  } catch (error) { report.errors.push('Kanal ' + channel.name + ': ' + error.message); }
}
module.exports = { create, restore, overwritePayload, verifySnapshot, checksum, snapshotMac, isShrink, issueConfirmation, listRestorable, latestTrusted, freeze };
