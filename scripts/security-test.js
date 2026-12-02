'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { AuditLogEvent, ChannelType, PermissionFlagsBits } = require('discord.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marvex-security-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;

(async () => {
  const storage = require('../services/storage');
  const backup = require('../services/sunucuYedek');
  const { classifyContent } = require('../events/automod');
  const { analyzeEntry, dangerousAdded } = require('../events/guard');
  const { isYoungAccount, agePolicy, RAID_LIMIT, YOUNG_LIMIT } = require('../events/member');
  const { canCloseTicket, ticketName } = require('../events/buttons');
  const { cleanPrize } = require('../events/giveaway');
  const panel = require('../commands/panel');

  const off = { link: false, invite: false, mention: false, flood: false, scam: false, caps: false };
  const samples = [
    ['https://example.com/a', 'İzinsiz bağlantı'],
    ['hxxps://evil.example/phish', 'İzinsiz bağlantı'],
    ['example[.]com/login', 'İzinsiz bağlantı'],
    ['example dot com', 'İzinsiz bağlantı'],
    ['h t t p s : / / example.com', 'İzinsiz bağlantı'],
    ['[tikla](https://evil.example)', 'İzinsiz bağlantı'],
    ['disc\u200Bord.gg/abc123', 'Discord sunucu daveti'],
    ['d i s c o r d . g g / abc123', 'Discord sunucu daveti'],
    ['discord.com/invite/abc123', 'Discord sunucu daveti'],
    ['dsc.gg/abc123', 'Discord sunucu daveti'],
    ['1.2.3.4/panel', 'İzinsiz bağlantı'],
    ['@everyone merhaba', 'Toplu etiket'],
    [Array.from({ length: 5 }, () => '<@12345678901234567>').join(' '), 'Etiket spamı'],
    ['satir\n'.repeat(12), 'Mesaj floodu'],
    ['A'.repeat(20), 'Mesaj floodu'],
    ['m'.repeat(24) + '.' + 'f'.repeat(6) + '.' + 't'.repeat(27), 'Zararlı içerik']
  ];
  for (const [text, expected] of samples) assert.equal(classifyContent(text, {}), expected, text);
  assert.equal(classifyContent('module.js içinde fonksiyon', {}), null);
  assert.equal(classifyContent('readme.md dosyasına bak', {}), null);
  assert.equal(classifyContent('https://example.com', off), null);
  assert.equal(classifyContent('discord.gg/abc123', { ...off, invite: true }), 'Discord sunucu daveti');
  assert.equal(classifyContent('normal topluluk mesajı', {}), null);

  const colorOnly = analyzeEntry({ action: AuditLogEvent.RoleUpdate, changes: [{ key: 'color', old: 1, new: 2 }] });
  assert.equal(colorOnly.track, false);
  const topicOnly = analyzeEntry({ action: AuditLogEvent.ChannelUpdate, changes: [{ key: 'topic', old: 'a', new: 'b' }] });
  assert.equal(topicOnly.track, false);
  const adminGrant = analyzeEntry({ action: AuditLogEvent.RoleUpdate, changes: [{ key: 'permissions', old: '0', new: PermissionFlagsBits.Administrator.toString() }] });
  assert.equal(adminGrant.immediate, true);
  assert.equal(adminGrant.mode, 'strip');
  assert.ok(dangerousAdded('0', PermissionFlagsBits.Administrator.toString()).length > 0);
  const kickGrant = analyzeEntry({ action: AuditLogEvent.RoleUpdate, changes: [{ key: 'permissions', old: '0', new: PermissionFlagsBits.KickMembers.toString() }] });
  assert.equal(kickGrant.immediate, false);
  assert.equal(kickGrant.track, true);
  const channelDelete = analyzeEntry({ action: AuditLogEvent.ChannelDelete, changes: [] });
  assert.equal(channelDelete.track, true);
  assert.equal(channelDelete.immediate, false);
  assert.equal(channelDelete.rule.mode, 'ban');
  const botAdd = analyzeEntry({ action: AuditLogEvent.BotAdd, changes: [] });
  assert.equal(botAdd.immediate, true);
  const webhook = analyzeEntry({ action: AuditLogEvent.WebhookCreate, changes: [] });
  assert.equal(webhook.rule.limit, 2);

  const now = Date.now();
  assert.equal(isYoungAccount(now - 2 * 86400000, now, 7), true);
  assert.equal(isYoungAccount(now - 30 * 86400000, now, 7), false);
  assert.equal(isYoungAccount(now - 1000, now, 0), false);
  assert.equal(agePolicy({ get: () => null }, 'g').raid, 7);
  assert.equal(agePolicy({ get: () => null }, 'g').quarantine, 0);
  assert.equal(agePolicy({ get: () => 0 }, 'g').raid, 0);
  assert.equal(YOUNG_LIMIT < RAID_LIMIT, true);

  assert.equal(canCloseTicket({ userId: 'u', ownerId: null, isStaff: true, mapped: false }), false);
  assert.equal(canCloseTicket({ userId: 'u', ownerId: 'u', isStaff: false, mapped: true }), true);
  assert.equal(canCloseTicket({ userId: 'stranger', ownerId: 'u', isStaff: false, mapped: true }), false);
  assert.equal(ticketName({ username: '../Genel Kanal!', id: '123456789012345678' }).startsWith('destek-'), true);
  assert.equal(ticketName({ username: '../Genel Kanal!', id: '123456789012345678' }).includes('/'), false);
  assert.equal(cleanPrize('@everyone bedava nitro <@123456789012345678>').includes('@everyone'), false);

  const memory = new Map();
  await storage.attachDriver({
    async loadAll() { return [...memory.entries()]; },
    async saveGuild(id, doc) { memory.set(id, JSON.parse(JSON.stringify(doc))); }
  });
  await storage.set('guild-test', 'kalici', { xp: 9, sicil: true });
  const record = await storage.addCase('guild-test', { type: 'WARN', targetId: 'user-1', moderatorId: 'staff-1', reason: 'saldiri testi' });
  await storage.flush();
  assert.equal(memory.get('guild-test').settings.kalici.xp, 9);
  assert.equal(memory.get('guild-test').cases[0].id, record.id);
  storage.debugResetMemory();
  assert.equal(storage.get('guild-test', 'kalici', null), null);
  await storage.loadFromDriver();
  assert.equal(storage.get('guild-test', 'kalici').xp, 9);
  assert.equal(storage.getCases('guild-test').length, 1);
  assert.equal(storage.getPersistence().durable, true);

  function role(id, name, permissions = 0n) {
    return { id, name, color: 0, hoist: false, mentionable: false, managed: false, position: 1, permissions: { bitfield: BigInt(permissions) } };
  }
  function channel(id, name, type = ChannelType.GuildText) {
    return { id, name, type, parentId: null, parent: null, position: 0, topic: null, nsfw: false, rateLimitPerUser: 0, bitrate: null, userLimit: null, permissionOverwrites: { cache: new Map() } };
  }
  function manager(items) {
    const map = new Map(items.map(item => [item.id, item]));
    return { cache: map, fetch: async () => map, get: id => map.get(id), values: () => map.values() };
  }
  const guildId = '123456789012345678';
  const full = {
    id: guildId,
    ownerId: 'owner-1',
    roles: manager([role('r1', 'A'), role('r2', 'B'), role('r3', 'C'), role('r4', 'D'), role('r5', 'E'), role('r6', 'F')]),
    channels: manager([channel('c1', 'bir'), channel('c2', 'iki'), channel('c3', 'uc'), channel('c4', 'dort'), channel('c5', 'bes'), channel('c6', 'alti')])
  };
  const first = await backup.create(full, { source: 'manual' });
  assert.equal(first.roles.length, 6);
  assert.equal(backup.verifySnapshot(first, guildId).ok, true);
  const shrunk = {
    id: guildId,
    roles: manager([role('r1', 'A')]),
    channels: manager([channel('c1', 'bir')])
  };
  const quarantined = await backup.create(shrunk, { source: 'auto' });
  assert.equal(quarantined.quarantined, true);
  assert.equal(backup.latestTrusted(guildId).roles.length, 6);
  assert.equal(backup.verifySnapshot(quarantined, guildId).ok, false);
  await backup.freeze(guildId, 60000);
  const frozen = await backup.create(full, { source: 'auto' });
  assert.equal(frozen.skipped, true);
  await storage.set(guildId, 'backupFrozenUntil', 0);

  const tampered = JSON.parse(JSON.stringify(backup.latestTrusted(guildId)));
  tampered.roles[0].permissions = PermissionFlagsBits.Administrator.toString();
  assert.equal(backup.verifySnapshot(tampered, guildId).ok, false);
  assert.equal(backup.verifySnapshot(first, '999').ok, false);
  await assert.rejects(() => backup.restore(full, { actorId: 'owner-1' }), /onaysız/);
  await assert.rejects(() => backup.restore(full, { actorId: 'intruder', token: 'x' }), /sunucu sahibi/);

  const edits = [];
  function editable(id, name, permissions) {
    const item = role(id, name, permissions);
    item.edit = async payload => { edits.push({ id, permissions: BigInt(payload.permissions) }); return item; };
    return item;
  }
  const collisionGuild = {
    id: guildId,
    ownerId: 'owner-1',
    members: { me: { permissions: { has: () => true } }, fetchMe: async () => collisionGuild.members.me },
    roles: manager([editable('live-a', 'Mod', 0n), editable('live-b', 'Mod', 0n)]),
    channels: manager([])
  };
  const collision = { id: 'col0001', guildId, createdAt: Date.now(), trusted: true, roles: [{ id: 'deleted-role', name: 'Mod', color: 0, hoist: false, mentionable: false, permissions: '8', position: 1 }], channels: [] };
  collision.checksum = backup.checksum(collision);
  await storage.set(guildId, 'latestBackup', collision);
  await storage.set(guildId, 'backupHistory', [first, collision]);
  const collisionToken = await backup.issueConfirmation(guildId, 'owner-1', collision.id);
  const collisionReport = await backup.restore(collisionGuild, { actorId: 'owner-1', token: collisionToken.token });
  assert.equal(edits.length, 0);
  assert.ok(collisionReport.errors.some(line => line.includes('birden fazla')));

  edits.length = 0;
  const uniqueGuild = {
    id: guildId,
    ownerId: 'owner-1',
    members: { me: { permissions: { has: () => true } }, fetchMe: async () => uniqueGuild.members.me },
    roles: manager([editable('live-mod', 'Mod', 0n)]),
    channels: manager([])
  };
  const named = { id: 'name0001', guildId, createdAt: Date.now(), trusted: true, roles: [{ id: 'other-mod', name: 'Mod', color: 0, hoist: false, mentionable: false, permissions: PermissionFlagsBits.Administrator.toString(), position: 1 }], channels: [] };
  named.checksum = backup.checksum(named);
  await storage.set(guildId, 'latestBackup', named);
  await storage.set(guildId, 'backupHistory', [first, named]);
  const namedToken = await backup.issueConfirmation(guildId, 'owner-1', named.id);
  await backup.restore(uniqueGuild, { actorId: 'owner-1', token: namedToken.token });
  assert.equal(edits.length, 1);
  assert.equal(edits[0].permissions & BigInt(PermissionFlagsBits.Administrator), 0n);

  edits.length = 0;
  const same = { id: 'id000001', guildId, createdAt: Date.now(), trusted: true, roles: [{ id: 'live-mod', name: 'Mod', color: 0, hoist: false, mentionable: false, permissions: PermissionFlagsBits.Administrator.toString(), position: 1 }], channels: [] };
  same.checksum = backup.checksum(same);
  await storage.set(guildId, 'latestBackup', same);
  await storage.set(guildId, 'backupHistory', [same]);
  const sameToken = await backup.issueConfirmation(guildId, 'owner-1', same.id);
  await backup.restore(uniqueGuild, { actorId: 'owner-1', token: sameToken.token });
  assert.equal(edits.at(-1).permissions & BigInt(PermissionFlagsBits.Administrator), BigInt(PermissionFlagsBits.Administrator));
  await assert.rejects(() => backup.restore(uniqueGuild, { actorId: 'owner-1', token: sameToken.token }), /onay/);

  const client = { user: { displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' }, storage };
  for (const page of ['home', 'welcome', 'logs', 'security', 'security-safe', 'automod', 'voice', 'community']) {
    const view = panel.buildPanel(client, { id: 'guild-test', name: 'MARVEX Test' }, page);
    assert.ok(view.components.length <= 5, page + ' satır: ' + view.components.length);
    for (const row of view.components) assert.ok(row.components.length <= 5, page);
    const title = view.embeds[0].toJSON().title || '';
    assert.equal(title.includes('<:'), true, page);
  }

  console.log('OK: güvenlik testleri geçti (AutoMod gizleme, Anti-Nuke, Anti-Raid, yedek bütünlüğü, yetki, kalıcı sürücü, panel sınırları).');
  fs.rmSync(dir, { recursive: true, force: true });
})().catch(error => { console.error(error); process.exit(1); });
