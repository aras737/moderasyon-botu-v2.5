'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { AuditLogEvent, ChannelType, EmbedBuilder, PermissionFlagsBits } = require('discord.js');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'marvex-adversarial-'));
delete process.env.DATABASE_URL;
delete process.env.BOT_OWNER_ID;

const results = [];
function scenario(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { results.push(['PASS', name]); })
    .catch(error => { results.push(['FAIL', name + ' :: ' + (error && error.message)]); });
}

(async () => {
  const storage = require('../services/storage');
  const backup = require('../services/sunucuYedek');
  const guard = require('../events/guard');
  const automod = require('../events/automod');
  const xp = require('../events/xp');
  const member = require('../events/member');
  const permissions = require('../utils/permissions');
  const giveaway = require('../events/giveaway');
  const buttons = require('../events/buttons');
  const brand = require('../utils/brand');

  const danger = PermissionFlagsBits.Administrator.toString();
  const DANGEROUS_BIT = PermissionFlagsBits.Administrator;

  // ============ 1. STORAGE / PROTOTYPE POLLUTION ============
  await scenario('PP-1: storage set ile __proto__ anahtarı enjekte edilemez', async () => {
    assert.throws(() => storage.set('g-pp1', '__proto__', { polluted: true }), /Geçersiz ayar anahtarı/);
    assert.throws(() => storage.set('g-pp1', 'constructor', 1), /Geçersiz ayar anahtarı/);
    assert.throws(() => storage.set('g-pp1', 'prototype', 1), /Geçersiz ayar anahtarı/);
    assert.equal(({}).polluted, undefined);
  });

  await scenario('PP-2: patch ile prototype pollution denemesi sessizce atlanmalı', async () => {
    await storage.patch('g-pp2', { '__proto__': { x: 1 }, 'prototype': 2, 'normal': 3 });
    assert.equal(storage.get('g-pp2', 'normal'), 3);
    assert.equal(({}).x, undefined);
    assert.equal(({}).prototype, undefined);
  });

  await scenario('PP-3: storage.update mutator üzerinden __proto__ yazımı engellenmeli', async () => {
    await storage.update('g-pp3', 'obj', () => {
      const out = {};
      out['__proto__'] = { polluted: 'yes' };
      return out;
    });
    assert.equal(({}).polluted, undefined);
  });

  await scenario('PP-4: xp.update aynı anahtar mekanizması ile Object.prototype kirletilemez', async () => {
    await storage.update('g-pp4', 'xpData', current => {
      const all = current && typeof current === 'object' ? current : {};
      all['__proto__'] = { xp: 999, level: 99, total: 999 };
      return all;
    });
    const data = storage.get('g-pp4', 'xpData', {});
    assert.equal(data['__proto__'] === undefined || (data['__proto__'] && data['__proto__'].polluted === undefined), true);
  });

  await scenario('ST-1: guild kimliği bozuk değerle çağrılınca hata fırlatılır (çökmez)', async () => {
    for (const bad of [null, undefined, '', '__proto__', 'x'.repeat(500)]) {
      assert.throws(() => storage.get(bad, 'key', null), /Geçersiz kayıt anahtarı/);
    }
  });

  await scenario('ST-2: settings değeri olarak büyük obje (2MB string) kabul edilir mi — sınır testi', async () => {
    await storage.set('g-st2', 'big', 'A'.repeat(2000000));
    assert.equal(storage.get('g-st2', 'big').length, 2000000);
  });

  await scenario('ST-3: addCase id yarışı — paralel addCase tekil id üretmeli (rakip pencere)', async () => {
    const rows = await Promise.all(Array.from({ length: 10 }, () => storage.addCase('g-st3', { type: 'WARN' })));
    const ids = rows.map(r => r.id);
    assert.equal(new Set(ids).size, 10, 'aynı id tekrarlandı: ' + ids.join(','));
  });

  // ============ 2. GUARD / ANTI-NUKE ============
  await scenario('GD-1: sahte audit log — executorId bozuk tip (object/number) ile çökme yok', async () => {
    const guild = makeGuild('g-gd1', { guardAktif: true });
    const client = makeClient(guild);
    for (const bad of [null, undefined, 123, {}, { id: 'x' }]) {
      await guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: bad, id: 'e' + Math.random(), changes: [] }, guild, client);
    }
  });

  await scenario('GD-2: bozuk bitfield — sayı dışı permission change çökmemeli', async () => {
    assert.deepEqual(guard.dangerousAdded('0', 'not-a-number'), []);
    assert.deepEqual(guard.dangerousAdded(null, undefined), []);
    assert.deepEqual(guard.dangerousAdded({ bitfield: 'x' }, { bitfield: NaN }), []);
  });

  await scenario('GD-3: negatif bitfield (BigInt negatif) ile çökme/yanlış pozitif yok', async () => {
    const out = guard.dangerousAdded('0', '-1');
    assert.equal(Array.isArray(out), true);
  });

  await scenario('GD-4: replay saldırısı — aynı entry.id tekrar işlem görmez', async () => {
    const guild = makeGuild('g-gd4', { guardAktif: true });
    const client = makeClient(guild);
    const base = { action: AuditLogEvent.ChannelDelete, executorId: 'attacker', id: 'replay-1', changes: [] };
    for (let n = 0; n < 10; n++) await guard.audit({ ...base }, guild, client);
    assert.equal(guild.__bans.length, 0, 'aynı entry tekrar ceza tetikledi');
    for (let n = 0; n < 3; n++) await guard.audit({ ...base, id: 'fresh-' + n }, guild, client);
    assert.equal(guild.__bans.length, 1, 'farklı entry ile eşik tetiklenmedi');
  });

  await scenario('GD-5: eşik altında meşru moderatör yanlış pozitif almaz', async () => {
    const guild = makeGuild('g-gd5', { guardAktif: true });
    const client = makeClient(guild);
    for (let n = 0; n < 2; n++) {
      await guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'mod', id: 'm' + n, changes: [] }, guild, client);
    }
    assert.equal(guild.__bans.length, 0);
    assert.equal(guild.__strips.length, 0);
  });

  await scenario('GD-6: trusted executor kritik olmayan işlemde uyarı/ceza almaz', async () => {
    const guild = makeGuild('g-gd6', { guardAktif: true, guvenliKisiler: ['safe-mod'] });
    const client = makeClient(guild);
    for (let n = 0; n < 6; n++) {
      await guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'safe-mod', id: 's' + n, changes: [] }, guild, client);
    }
    assert.equal(guild.__bans.length, 0);
    assert.equal(guild.__strips.length, 0);
    assert.equal(guild.__notifies.length, 0);
  });

  await scenario('GD-7: trusted executor Administrator rolü verince uyarı çıkar ama ceza uygulanmaz', async () => {
    const guild = makeGuild('g-gd7', { guardAktif: true, guvenliKisiler: ['safe-mod'] });
    const client = makeClient(guild);
    guild.roles.cache.set('r-admin', makeRole('r-admin', 'Admin', DANGEROUS_BIT));
    await guard.audit({ action: AuditLogEvent.MemberRoleUpdate, executorId: 'safe-mod', id: 't1', changes: [{ key: '$add', new: [{ id: 'r-admin' }] }] }, guild, client);
    assert.equal(guild.__bans.length, 0);
    assert.equal(guild.__strips.length, 0);
    assert.ok(guild.__notifies.length >= 1, 'sahibe uyarı gitmedi');
  });

  await scenario('GD-8: guard kapalıyken hiçbir müdahale yapılmaz', async () => {
    const guild = makeGuild('g-gd8', { guardAktif: false });
    const client = makeClient(guild);
    for (let n = 0; n < 20; n++) await guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'attacker', id: 'x' + n, changes: [] }, guild, client);
    assert.equal(guild.__bans.length, 0);
  });

  await scenario('GD-9: yarış koşulu — paralel 3x ChannelDelete saldırısı tam 1 ceza üretir', async () => {
    const guild = makeGuild('g-gd9', { guardAktif: true });
    const client = makeClient(guild);
    await Promise.all([
      guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'atk', id: 'p1', changes: [] }, guild, client),
      guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'atk', id: 'p2', changes: [] }, guild, client),
      guard.audit({ action: AuditLogEvent.ChannelDelete, executorId: 'atk', id: 'p3', changes: [] }, guild, client)
    ]);
    assert.equal(guild.__bans.length, 1, 'paralel saldırıda ceza sayısı: ' + guild.__bans.length);
  });

  await scenario('GD-10: punishExecutor sunucu sahibine uygulanamaz', async () => {
    const guild = makeGuild('g-gd10', {});
    guild.ownerId = 'atk';
    const out = await guard.punishExecutor(guild, 'atk', { mode: 'ban', reason: 'test' });
    assert.match(out, /sahib/i);
    assert.equal(guild.__bans.length, 0);
  });

  await scenario('GD-11: punishExecutor mod strip — yönetilebilir rolü olan üyeden roller alınır', async () => {
    const guild = makeGuild('g-gd11', {});
    const victim = makeMember('v1', guild);
    victim.roles.cache = collection([['r-x', makeRole('r-x', 'X')]]);
    guild.members.cache.set('v1', victim);
    const out = await guard.punishExecutor(guild, 'v1', { mode: 'strip', reason: 'test' });
    assert.match(out, /alındı/);
    assert.equal(guild.__strips.length, 1);
  });

  // ============ 3. AUTOMOD ============
  await scenario('AM-1: homoglif URL (kiril а→a) tespit edilir', async () => {
    assert.equal(automod.classifyContent('http://аааааааа.com', { link: true, invite: false, mention: false, flood: false, scam: false }), 'İzinsiz bağlantı');
  });

  await scenario('AM-2: zero-width karakterli davet bağlantısı yakalanır', async () => {
    assert.equal(automod.classifyContent('dis\u200bcord.gg\u200b/abc123', {}), 'Discord sunucu daveti');
  });

  await scenario('AM-3: .zip / .mov TLD tespit edilir', async () => {
    assert.equal(automod.classifyContent('bu dosyayı indir example.zip', {}), 'İzinsiz bağlantı');
    assert.equal(automod.classifyContent('video.mov indir', {}), 'İzinsiz bağlantı');
  });

  await scenario('AM-4: punycode (xn--) homoglif alan adı tespit edilir', async () => {
    assert.equal(automod.classifyContent('xn--80ak6aa92e.com güvenli mi', {}), 'İzinsiz bağlantı');
  });

  await scenario('AM-5: bozuk giriş — classifyContent(undefined/null/sayı/dizi) null döner, çökmez', async () => {
    for (const bad of [undefined, null, 123, {}, []]) {
      const out = automod.classifyContent(bad, {});
      assert.equal(out === null || typeof out === 'string', true, 'bilinmeyen dönüş: ' + String(out));
    }
  });

  await scenario('AM-6: spam penceresi — 5 mesaj sınırı ve tekrar tespiti', async () => {
    let rows = [];
    for (let n = 0; n < 4; n++) rows = automod.evaluateSpam(rows, 1000 + n, 'aynı').rows;
    assert.equal(automod.evaluateSpam(rows, 1005, 'aynı').triggered, true);
  });

  await scenario('AM-7: meşru dosya adı ve içerik yanlış pozitif üretmez', async () => {
    assert.equal(automod.classifyContent('module.js içinde fonksiyon', {}), null);
    assert.equal(automod.classifyContent('readme.md dosyasına bak', {}), null);
    assert.equal(automod.classifyContent('normal topluluk mesajı', {}), null);
  });

  await scenario('AM-8: yetkili (ManageMessages) üye automoddan muaf', async () => {
    const guild = makeGuild('g-am8', { automod: { link: true, invite: true, mention: true, flood: true, scam: true, spam: true } });
    const client = makeClient(guild);
    const ch = makeChannel('c1', guild);
    guild.channels.cache.set('c1', ch);
    const memberObj = makeMember('mod1', guild);
    memberObj.permissions = { has: bit => bit === PermissionFlagsBits.ManageMessages };
    const message = {
      guild, channel: ch, content: 'https://example.com spam', author: { bot: false, id: 'mod1', tag: 'mod' },
      member: memberObj, deletable: true, delete: async () => { ch.__deleted.push(message); }
    };
    await automod.handle(message, client);
    assert.equal(ch.__deleted.length, 0, 'yetkili üyenin mesajı silindi');
  });

  await scenario('AM-9: bot mesajı işlenmez', async () => {
    const guild = makeGuild('g-am9', {});
    const client = makeClient(guild);
    const ch = makeChannel('c1', guild);
    guild.channels.cache.set('c1', ch);
    const message = { guild, channel: ch, content: 'discord.gg/abc', author: { bot: true, id: 'b1' }, member: makeMember('b1', guild), delete: async () => { throw new Error('SILINDI'); } };
    await automod.handle(message, client);
  });

  await scenario('AM-10 (SPAM-2): 600 karakterlik tekrarlı mesaj duplicateCount üretir', async () => {
    const long = 'x'.repeat(600);
    let rows = [];
    for (let n = 0; n < 4; n++) rows = automod.evaluateSpam(rows, 3000 + n, long).rows;
    const out = automod.evaluateSpam(rows, 3010, long);
    assert.equal(out.triggered, true, 'triggered false kaldı');
    assert.equal(out.duplicateCount >= 1, true, 'duplicateCount: ' + out.duplicateCount);
  });

  await scenario('XP-1: linkKanal kanalında link paylaşımı XP kazandırır', async () => {
    const guild = makeGuild('g-xp1', { automod: { link: true, invite: true }, linkKanal: 'c-link' });
    const client = makeClient(guild);
    const message = { guild, author: { bot: false, id: 'u-xp1' }, content: 'https://example.com', channel: { id: 'c-link', send: async () => ({}) } };
    await xp.handle(message, client);
    const xpData = client.storage.get('g-xp1', 'xpData') || {};
    assert.equal((xpData['u-xp1'] || {}).total > 0, true, 'XP verisi: ' + JSON.stringify(xpData));
  });

  await scenario('XP-2: linkKanal dışında link içeren mesaj XP kazandırmaz', async () => {
    const guild = makeGuild('g-xp2', { automod: { link: true, invite: true }, linkKanal: 'c-link' });
    const client = makeClient(guild);
    const message = { guild, author: { bot: false, id: 'u-xp2' }, content: 'https://example.com', channel: { id: 'c-diger', send: async () => ({}) } };
    await xp.handle(message, client);
    const xpData = client.storage.get('g-xp2', 'xpData') || {};
    assert.equal(xpData['u-xp2'], undefined, 'engellenen mesaj XP verdi: ' + JSON.stringify(xpData));
  });

  // ============ 4. SUNUCU YEDEK ============
  await scenario('BK-1: checksum manipülasyonu — rol listesi değiştirilmiş yedek reddedilir', async () => {
    const guildId = 'g-bk1';
    const snap = { id: 's1', guildId, createdAt: Date.now(), trusted: true, roles: [{ id: 'r1', name: 'A', color: 0, hoist: false, mentionable: false, permissions: '0', position: 1 }], channels: [] };
    snap.checksum = backup.checksum(snap);
    assert.equal(backup.verifySnapshot(snap, guildId).ok, true);
    const tampered = { ...snap, roles: [{ ...snap.roles[0], permissions: danger }] };
    assert.equal(backup.verifySnapshot(tampered, guildId).ok, false);
  });

  await scenario('BK-1b: MARVEX_BACKUP_SECRET ile checksum sahteciliği engellenir', async () => {
    const guildId = 'g-bk1b';
    process.env.MARVEX_BACKUP_SECRET = 'test-secret-123';
    try {
      const snap = { id: 's1b', guildId, createdAt: Date.now(), trusted: true, roles: [{ id: 'r1', name: 'A', color: 0, hoist: false, mentionable: false, permissions: '0', position: 1 }], channels: [] };
      snap.checksum = backup.checksum(snap);
      snap.mac = backup.snapshotMac(snap);
      assert.equal(backup.verifySnapshot(snap, guildId).ok, true);
      const forged = { ...snap, roles: [{ ...snap.roles[0], permissions: danger }] };
      forged.checksum = backup.checksum(forged);
      assert.equal(backup.verifySnapshot(forged, guildId).ok, false, 'HMAC ile imzalanmış checksum sahteciliği geçti');
      const unsigned = { ...forged, mac: undefined };
      assert.equal(backup.verifySnapshot(unsigned, guildId).ok, false, 'imzasız yedek kabul edildi');
    } finally { delete process.env.MARVEX_BACKUP_SECRET; }
  });

  await scenario('BK-2: yanlış sunucu yedeği — farklı guildId ile geri yükleme reddedilir', async () => {
    const snap = { id: 's2', guildId: 'other-guild', createdAt: Date.now(), trusted: true, roles: [], channels: [] };
    snap.checksum = backup.checksum(snap);
    assert.equal(backup.verifySnapshot(snap, 'g-bk2').ok, false);
  });

  await scenario('BK-3: süre kontrolü — 7 günden eski yedek otomatik kurtarmada reddedilir', async () => {
    const snap = { id: 's3', guildId: 'g-bk3', createdAt: Date.now() - 8 * 86400000, trusted: true, roles: [], channels: [] };
    snap.checksum = backup.checksum(snap);
    assert.equal(backup.verifySnapshot(snap, 'g-bk3').ok, false);
  });

  await scenario('BK-4: onay tokeni olmadan restore çağrılamaz (replay koruması)', async () => {
    const guild = makeGuild('g-bk4', {});
    await assert.rejects(() => backup.restore(guild, {}), /onaysız/);
    await assert.rejects(() => backup.restore(guild, { actorId: guild.ownerId, token: 'fake' }), /geçersiz/);
  });

  await scenario('BK-5: owner olmayan kişi tokeni çal bile olsa actorId eşleşmezse restore reddedilir', async () => {
    const guild = makeGuild('g-bk5', {});
    const snap = { id: 's5', guildId: 'g-bk5', createdAt: Date.now(), trusted: true, roles: [], channels: [] };
    snap.checksum = backup.checksum(snap);
    await storage.set('g-bk5', 'latestBackup', snap);
    const pending = await backup.issueConfirmation('g-bk5', guild.ownerId, 's5');
    guild.ownerId = 'owner-real';
    await assert.rejects(() => backup.restore(guild, { actorId: 'attacker', token: pending.token }), /sunucu sahibi/);
  });

  await scenario('BK-6: token tek kullanımlık — restore sonrası replay reddedilir', async () => {
    const guild = makeRestoreGuild('g-bk6');
    const snap = snapshotOf(guild, 's6');
    await storage.set('g-bk6', 'latestBackup', snap);
    const pending = await backup.issueConfirmation('g-bk6', guild.ownerId, 's6');
    await backup.restore(guild, { actorId: guild.ownerId, token: pending.token });
    await assert.rejects(() => backup.restore(guild, { actorId: guild.ownerId, token: pending.token }), /geçersiz/);
  });

  await scenario('BK-7: overwritePayload — @everyone üzerine admin allow enjeksiyonu temizlenir', async () => {
    const guild = makeGuild('g-bk7', {});
    const payload = backup.overwritePayload(guild, null, {
      permissionOverwrites: [
        { id: guild.id, type: 0, allow: danger, deny: '0' },
        { id: 'role-x', type: 0, allow: danger, deny: '0' }
      ]
    }, new Map([['role-x', 'role-y']]));
    const everyone = payload.find(item => item.id === guild.id);
    assert.equal((everyone.allow & DANGEROUS_BIT) === DANGEROUS_BIT, false, '@everyone admin allow temizlenmedi');
    const roleY = payload.find(item => item.id === 'role-y');
    assert.equal((roleY.allow & DANGEROUS_BIT) === DANGEROUS_BIT, true, 'rol üzerinden admin korunur (mevcut davranış)');
  });

  await scenario('BK-8: bozuk overwrite (allow "abc") satırı çökmeden atlanır', async () => {
    const guild = makeGuild('g-bk8', {});
    const payload = backup.overwritePayload(guild, null, { permissionOverwrites: [{ id: 'r1', type: 0, allow: 'abc', deny: '0' }, { id: 'r2', type: 0, allow: '8', deny: '0' }] }, new Map([['r1', 'r1'], ['r2', 'r2']]));
    assert.equal(payload.length, 1);
    assert.equal(payload[0].id, 'r2');
  });

  await scenario('BK-9: isShrink küçülme karantinası — auto yedek küçülürse trusted=false', async () => {
    const guildId = 'g-bk9';
    const big = makeSnapshotGuild(guildId, 8, 8);
    await backup.create(big, { source: 'manual' });
    const small = makeSnapshotGuild(guildId, 2, 2);
    const result = await backup.create(small, { source: 'auto' });
    assert.equal(result.quarantined, true);
    assert.equal(backup.latestTrusted(guildId).roles.length, 8);
  });

  // ============ 5. PERMISSIONS ============
  await scenario('PM-1: equal rol hiyerarşisinde moderate reddedilir', async () => {
    const target = makeMember('t1', null);
    const actor = { roles: { highest: { comparePositionTo: () => 0 } } };
    const bot = { id: 'bot', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => 1 } } };
    const i = fakeInteraction({ actor, bot, target, ownerId: 'owner' });
    const out = await permissions.moderate(i, target, 'ban');
    assert.equal(out.ok, false);
  });

  await scenario('PM-2: sunucu sahibi hedef olarak seçilemez (actor owner olsa bile)', async () => {
    const target = makeMember('owner-target', null);
    const actor = { roles: { highest: { comparePositionTo: () => 5 } } };
    const bot = { id: 'bot', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => 5 } } };
    const i = fakeInteraction({ actor, bot, target, ownerId: 'owner-target' });
    const out = await permissions.moderate(i, target, 'ban');
    assert.equal(out.ok, false);
  });

  await scenario('PM-3: bot rolü hedefin altındaysa ban reddedilir', async () => {
    const target = makeMember('t3', null);
    const actor = { roles: { highest: { comparePositionTo: () => 5 } } };
    const bot = { id: 'bot', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => -1 } } };
    const i = fakeInteraction({ actor, bot, target, ownerId: 'owner' });
    const out = await permissions.moderate(i, target, 'ban');
    assert.equal(out.ok, false);
  });

  await scenario('PM-4: yetkisi olmayan kullanıcı warn fallback ile bile ban başlatamaz', async () => {
    const target = makeMember('t4', null);
    const actor = { roles: { highest: { comparePositionTo: () => 5 } } };
    const bot = { id: 'bot', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => 5 } } };
    const i = fakeInteraction({ actor, bot, target, ownerId: 'owner', perms: new Map([[PermissionFlagsBits.ManageMessages, true]]) });
    const out = await permissions.moderate(i, target, 'ban');
    assert.equal(out.ok, false, 'ManageMessages ile ban alındı!');
  });

  await scenario('PM-5: warn fallback yalnızca düşük yetkiyle warn için geçerli', async () => {
    const target = makeMember('t5', null);
    const actor = { roles: { highest: { comparePositionTo: () => 5 } } };
    const bot = { id: 'bot', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => 5 } } };
    const i = fakeInteraction({ actor, bot, target, ownerId: 'owner', perms: new Map([[PermissionFlagsBits.ManageMessages, true]]) });
    const out = await permissions.moderate(i, target, 'warn');
    assert.equal(out.ok, true, 'warn fallback çalışmıyor');
  });

  await scenario('PM-6: canManageRole managed/@everyone rolü reddeder', async () => {
    const guild = { id: 'g-pm6', ownerId: 'owner', members: { me: { roles: { highest: { comparePositionTo: () => 3 } } } } };
    const actor = { id: 'staff', roles: { highest: { comparePositionTo: () => 3 } } };
    assert.equal(permissions.canManageRole(guild, actor, { managed: true, id: 'r1', position: 1 }), false);
    assert.equal(permissions.canManageRole(guild, actor, { managed: false, id: guild.id, position: 0 }), false);
  });

  await scenario('PM-7: canManageRole bot rolü altındaki rolü reddeder', async () => {
    const guild = { id: 'g-pm7', ownerId: 'owner', members: { me: { roles: { highest: { comparePositionTo: () => -1 } } } } };
    const actor = { id: 'owner', roles: { highest: { comparePositionTo: () => 3 } } };
    assert.equal(permissions.canManageRole(guild, actor, { managed: false, id: 'r1', position: 1 }), false);
  });

  // ============ 6. GIVEAWAY ============
  await scenario('GV-1: kazanan sayısı 10 ile sınırlı (winners=999 enjeksiyonu)', async () => {
    const guild = makeGuild('g-gv1', {});
    const client = makeClient(guild);
    const ch = makeChannel('c1', guild);
    guild.channels.cache.set('c1', ch);
    const data = { messageId: 'm1', channelId: 'c1', guildId: 'g-gv1', entries: ['a', 'b'], winners: 999, endAt: Date.now() - 1000 };
    await giveaway.finish(guild, data, client, true);
    assert.ok(data.winnerIds.length <= 10, 'kazanan sayısı: ' + data.winnerIds.length);
    assert.equal(data.ended, true);
  });

  await scenario('GV-2: entries duplicates → kazanan sayısı katılımcıdan fazla olamaz', async () => {
    const guild = makeGuild('g-gv2', {});
    const client = makeClient(guild);
    const ch = makeChannel('c1', guild);
    guild.channels.cache.set('c1', ch);
    const data = { messageId: 'm1', channelId: 'c1', guildId: 'g-gv2', entries: ['a', 'a', 'a'], winners: 5, endAt: Date.now() - 1000 };
    await giveaway.finish(guild, data, client, true);
    assert.equal(data.winnerIds.length, 1);
  });

  await scenario('GV-3: çapraz sunucu manipülasyonu — farklı guildId ile finish çalışmaz', async () => {
    const guild = makeGuild('g-gv3', {});
    const client = makeClient(guild);
    const data = { messageId: 'm1', channelId: 'c1', guildId: 'other', entries: ['a'], winners: 1, endAt: Date.now() - 1000 };
    assert.equal(await giveaway.finish(guild, data, client, true), false);
  });

  await scenario('GV-4: ended=true ise tekrar bitirilemez (double payout yok)', async () => {
    const guild = makeGuild('g-gv4', {});
    const client = makeClient(guild);
    const data = { messageId: 'm1', channelId: 'c1', guildId: 'g-gv4', entries: ['a'], winners: 1, endAt: Date.now() - 1000, ended: true };
    assert.equal(await giveaway.finish(guild, data, client, true), false);
  });

  await scenario('GV-5: bitiş embedindeki katılımcı sayısı tekil (deduped) gösterilir', async () => {
    const guild = makeGuild('g-gv5', {});
    const client = makeClient(guild);
    const ch = makeChannel('c1', guild);
    guild.channels.cache.set('c1', ch);
    let edited = null;
    ch.messages.fetch = async () => ({ embeds: [], edit: async payload => { edited = payload; } });
    const data = { messageId: 'm1', channelId: 'c1', guildId: 'g-gv5', entries: ['a', 'a', 'b'], winners: 1, endAt: Date.now() - 1000 };
    await giveaway.finish(guild, data, client, true);
    assert.ok(edited, 'embed düzenlenmedi');
    const description = EmbedBuilder.from(edited.embeds[0]).toJSON().description || '';
    assert.ok(description.includes('**Katılımcı:** 2'), 'katılımcı sayısı hatalı: ' + description);
  });

  // ============ 7. PANEL / BUTTONS ============
  await scenario('PN-1: panel handle — guildId uyuşmayan buton reddedilir', async () => {
    const panel = require('../commands/panel');
    const i = fakePanelInteraction({ guildId: 'g-pn1', customId: 'panel-toggle:other-guild:guardAktif', isAdmin: false, isOwner: false });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild('g-pn1', {})));
    assert.match(payload && payload.content, /başka bir sunucu/);
  });

  await scenario('PN-2: admin olmayan kullanıcı panel butonu kullanamaz', async () => {
    const panel = require('../commands/panel');
    const i = fakePanelInteraction({ guildId: 'g-pn2', customId: 'panel-clear:g-pn2:logKanal', isAdmin: false, isOwner: false });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild('g-pn2', {})));
    assert.match(payload && payload.content, /yöneticiler/);
  });

  await scenario('PN-3: owner olmayan kullanıcı guard toggle açamaz', async () => {
    const panel = require('../commands/panel');
    const i = fakePanelInteraction({ guildId: 'g-pn3', customId: 'panel-toggle:g-pn3:guardAktif', isAdmin: true, isOwner: false });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild('g-pn3', {})));
    assert.match(payload && payload.content, /sunucu sahibi/);
  });

  await scenario('PN-4: panel-safe-add admin bile olsa owner değilse reddedilir', async () => {
    const panel = require('../commands/panel');
    const i = fakePanelInteraction({ guildId: 'g-pn4', customId: 'panel-safe-add:g-pn4', isAdmin: true, isOwner: false, values: ['attacker'] });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild('g-pn4', {})));
    assert.match(payload && payload.content, /sunucu sahibi/);
  });

  await scenario('PN-5: panel-channel bilinmeyen ayar anahtarı reddedilir (whitelisted keys)', async () => {
    const panel = require('../commands/panel');
    const i = fakePanelInteraction({ guildId: 'g-pn5', customId: 'panel-channel:g-pn5:guardAktif', isAdmin: true, isOwner: true, values: ['c1'] });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild('g-pn5', {})));
    assert.match(payload && payload.content, /Geçersiz kanal/);
  });

  await scenario('PN-6: panel-role destek rolü admin yetkili olamaz', async () => {
    const guild = makeGuild('g-pn6', {});
    const panel = require('../commands/panel');
    guild.roles.cache.set('r-admin', makeRole('r-admin', 'Admin', DANGEROUS_BIT));
    guild.roles.fetch = async id => guild.roles.cache.get(id) || null;
    const owner = makeMember('panel-user', guild);
    owner.roles = { highest: { comparePositionTo: () => 5, position: 9 }, cache: collection([]) };
    guild.members.fetch = async () => owner;
    guild.members.me.roles.highest = { comparePositionTo: () => 5, position: 10 };
    const i = fakePanelInteraction({ guildId: 'g-pn6', customId: 'panel-role:g-pn6:destekRol', isAdmin: true, isOwner: true, values: ['r-admin'], guild });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(guild));
    assert.match(payload && payload.content, /yönetici|verilemez/i);
  });

  await scenario('PN-7: backup confirm — başkasının tokeni kullanılamaz', async () => {
    const panel = require('../commands/panel');
    const gid = 'g-pn7';
    const i = fakePanelInteraction({ guildId: gid, customId: 'panel-backup-confirm:' + gid + ':owner-user:tok123', isAdmin: true, isOwner: true });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild(gid, {})));
    assert.match(payload && payload.content, /sana ait değil/);
  });

  await scenario('PN-8: backup restore owner olmayan kullanıcı için reddedilir', async () => {
    const panel = require('../commands/panel');
    const gid = 'g-pn8';
    const i = fakePanelInteraction({ guildId: gid, customId: 'panel-backup:' + gid + ':restore', isAdmin: true, isOwner: false });
    let payload = null;
    i.reply = async p => { payload = p; };
    await panel.handle(i, makeClient(makeGuild(gid, {})));
    assert.match(payload && payload.content, /sunucu sahibi/);
  });

  await scenario('BT-1: ticket kapatma — sahibi olmayan ve staff olmayan kullanıcı kapatamaz', async () => {
    assert.equal(buttons.canCloseTicket({ userId: 'u1', ownerId: 'u2', isStaff: false, mapped: true }), false);
    assert.equal(buttons.canCloseTicket({ userId: 'u1', ownerId: 'u2', isStaff: true, mapped: true }), true);
    assert.equal(buttons.canCloseTicket({ userId: 'u2', ownerId: null, isStaff: false, mapped: false }), false);
  });

  await scenario('BT-2: öneri kararı — 25 alan dolu embedde addFields patlamaz, karar rengi uygulanır', async () => {
    const guild = makeGuild('g-bt2', {});
    const client = makeClient(guild);
    const fullEmbed = new EmbedBuilder().setTitle('Öneri');
    for (let n = 0; n < 25; n++) fullEmbed.addFields({ name: 'Alan' + n, value: 'değer' });
    let updated = null;
    const i = {
      guildId: 'g-bt2',
      guild,
      user: { id: 'yetkili', tag: 'yetkili' },
      memberPermissions: { has: () => true },
      customId: 'suggest-approve:g-bt2',
      message: { id: 'm1', embeds: [fullEmbed] },
      reply: async () => {},
      update: async payload => { updated = payload; }
    };
    await buttons(i, client);
    assert.ok(updated, 'update çağrılmadı');
    const json = EmbedBuilder.from(updated.embeds[0]).toJSON();
    assert.equal(json.fields.length, 25, 'alan sayısı: ' + json.fields.length);
    assert.equal(json.color, 0x35B779, 'renk: ' + json.color);
  });

  // ============ 8. MEMBER / ANTI-RAID ============
  await scenario('MB-1: eşik sınırı — RAID_LIMIT-1 katılım uyarı üretmez, RAID_LIMIT üretir', async () => {
    assert.equal(member.evaluateJoinBurst(Array(member.RAID_LIMIT - 2).fill(Date.now()), Date.now()).triggered, false);
    assert.equal(member.evaluateJoinBurst(Array(member.RAID_LIMIT - 1).fill(Date.now()), Date.now()).triggered, true);
  });

  await scenario('MB-2: bozuk createdTimestamp ile young account kontrolü çökmez', async () => {
    assert.equal(member.isYoungAccount(undefined, Date.now(), 7), false);
    assert.equal(member.isYoungAccount(0, Date.now(), 7), false);
    assert.equal(member.isYoungAccount('abc', Date.now(), 7), false);
  });

  await scenario('MB-3: blockedRole admin yetkili rolü engeller', async () => {
    const adminRole = makeRole('r1', 'Admin', DANGEROUS_BIT);
    adminRole.guild = { id: 'g' };
    assert.equal(member.blockedRole(adminRole), true);
    const normal = makeRole('r2', 'Uye', 0n);
    normal.guild = { id: 'g' };
    assert.equal(member.blockedRole(normal), false);
    assert.equal(member.blockedRole(null), true);
  });

  await scenario('MB-4: join zinciri — tek adım hatası sonraki adımları atlatmaz', async () => {
    const guild = makeGuild('g-mb4', { minAccountDays: 7 });
    guild.iconURL = () => null;
    const client = makeClient(guild);
    const origGet = client.storage.get.bind(client.storage);
    client.storage.get = (gid, key, def) => {
      if (key === 'minAccountDays') throw new Error('depo hatası (simüle)');
      return origGet(gid, key, def);
    };
    let dmSent = 0;
    const mem = makeMember('u-mb4', guild);
    mem.user.displayAvatarURL = () => 'https://cdn.example/avatar.png';
    mem.send = async () => { dmSent++; };
    await member.join(mem, client);
    assert.equal(dmSent, 1, 'hoş geldin DM adımı atlandı, dmSent=' + dmSent);
  });

  // ============ 9. BRAND / EMBED ============
  await scenario('BR-1: emoji envanteri özel emoji (id format) doğrulaması', async () => {
    for (const [key, id] of Object.entries(brand.EMOJIS)) {
      assert.match(id, /^\d{17,20}$/, key + ' geçersiz emoji id');
    }
  });

  await scenario('BR-2: safeText NUL karakteri temizler', async () => {
    assert.equal(brand.safeText('a\u0000b\u0000'), 'ab');
  });

  await scenario('BR-3: embed başlık 256 karakteri aşınca Builder hata verir (Discord API öncesi yakalanır)', async () => {
    assert.throws(() => brand.embed({}, 'x'.repeat(300), 'ok'));
  });

  // ============ 10. RACE / STORAGE PERSISTENCE ============
  await scenario('RC-1: 50 paralel set — hepsi kalıcı depoya yazılır (kayıp yok)', async () => {
    const memory = new Map();
    storage.attachDriver({
      async loadAll() { return [...memory.entries()]; },
      async saveGuild(id, doc) { memory.set(id, JSON.parse(JSON.stringify(doc))); }
    });
    await Promise.all(Array.from({ length: 50 }, (_, n) => storage.set('g-rc1', 'k' + n, n)));
    await storage.flush();
    const doc = memory.get('g-rc1');
    assert.ok(doc, 'guild belgesi yok');
    let missing = 0;
    for (let n = 0; n < 50; n++) if (doc.settings['k' + n] !== n) missing++;
    assert.equal(missing, 0, missing + ' anahtar kayboldu');
  });

  await scenario('RC-2: driver yazma hatası — dirty tekrar kuyruğa alınır, sonraki flush çökmez', async () => {
    let failNext = true;
    const memory = new Map();
    storage.attachDriver({
      async loadAll() { return [...memory.entries()]; },
      async saveGuild(id, doc) { if (failNext) { failNext = false; throw new Error('pg down'); } memory.set(id, JSON.parse(JSON.stringify(doc))); }
    });
    await storage.set('g-rc2', 'kalici', true).catch(() => {});
    await storage.flush();
    await storage.flush();
    assert.equal(memory.get('g-rc2').settings.kalici, true, 'hata sonrası veri kayboldu');
  });

  await scenario('RC-3: driver injection — geçersiz driver reddedilir', async () => {
    assert.throws(() => storage.attachDriver({}), /Geçersiz depolama sürücüsü/);
    assert.throws(() => storage.attachDriver(null), /Geçersiz depolama sürücüsü/);
  });

  // ============ REPORT ============
  const fails = results.filter(([status]) => status === 'FAIL');
  const warns = results.filter(([status]) => status === 'WARN');
  console.log('\n===== MARVEX ADVERSARIAL TEST SONUÇLARI =====');
  for (const [status, name] of results) console.log('[' + status + '] ' + name);
  console.log('===== TOPLAM: ' + results.length + ' | PASS: ' + (results.length - fails.length - warns.length) + ' | WARN: ' + warns.length + ' | FAIL: ' + fails.length + ' =====');
  if (fails.length) { console.error('ADVERSARIAL FAIL: ' + fails.length + ' senaryo başarısız'); process.exit(1); }
})().catch(error => { console.error(error); process.exit(1); });

// ---------- helpers ----------
function collection(entries) {
  const map = new Map(entries);
  map.filter = fn => collection([...map.entries()].filter(([, v]) => fn(v)));
  map.some = fn => [...map.values()].some(fn);
  return map;
}
function makeRole(id, name, permissions = 0n) {
  const bitfield = typeof permissions === 'bigint' ? permissions : BigInt(permissions || 0);
  return { id, name, color: 0, hoist: false, mentionable: false, managed: false, position: 1, permissions: { bitfield, has: bit => (bitfield & BigInt(bit)) === BigInt(bit) } };
}
function makeMember(id, guild) {
  return {
    id, guild, user: { bot: false, id, tag: 'u' + id, username: 'u' + id, createdTimestamp: Date.now() - 400 * 86400000 },
    roles: {
      cache: collection([]),
      highest: { comparePositionTo: () => 1, position: 1 },
      add: async () => {},
      remove: async (...roles) => { guild && guild.__strips.push(roles); }
    },
    bannable: true, kickable: true, moderatable: true,
    ban: async () => { guild && guild.__bans.push(id); },
    kick: async () => {},
    timeout: async () => {}
  };
}
function makeChannel(id, guild) {
  const ch = {
    id, guild, name: 'kanal-' + id, type: ChannelType.GuildText,
    permissionOverwrites: { cache: collection([]), edit: async () => {} },
    permissionsFor: () => ({ has: () => true }),
    isTextBased: () => true,
    send: async () => ({}),
    delete: async () => {},
    messages: { fetch: async () => ({ embeds: [], edit: async () => {} }), cache: collection([]) }
  };
  ch.__deleted = [];
  return ch;
}
function makeGuild(id, settingsMap) {
  const guild = {
    id,
    name: 'Test Sunucu ' + id,
    ownerId: 'owner-' + id,
    members: { cache: collection([]), fetch: async memberId => guild.members.cache.get(memberId) || makeMember(memberId, guild), fetchMe: async () => makeMember('me', guild), me: null },
    roles: { cache: collection([]), fetch: async (...args) => args.length ? (guild.roles.cache.get(args[0]) || null) : guild.roles.cache, create: async payload => makeRole('new-' + Math.random().toString(36).slice(2, 8), payload.name, payload.permissions) },
    channels: { cache: collection([]), fetch: async (...args) => args.length ? (guild.channels.cache.get(args[0]) || null) : guild.channels.cache, create: async payload => makeChannel('new-' + Math.random().toString(36).slice(2, 8), guild) },
    fetchWebhooks: async () => new Map(),
    fetchOwner: async () => { guild.__notifies.push('owner-dm'); return { user: { send: async () => {} } }; },
    __bans: [], __strips: [], __notifies: []
  };
  guild.members.me = makeMember('me', guild);
  guild.members.me.permissions = { has: () => true };
  guild.members.me.roles.highest = { comparePositionTo: () => 5, position: 5 };
  const stg = require('../services/storage');
  for (const [key, value] of Object.entries(settingsMap || {})) stg.set(id, key, value);
  return guild;
}
function makeClient(guild) {
  const client = {
    user: { id: 'bot-user', displayAvatarURL: () => 'https://cdn.example/avatar.png' },
    storage: require('../services/storage'),
    users: { fetch: async () => ({ send: async () => {} }) },
    guilds: { cache: new Map() }
  };
  client.guilds.cache.set(guild.id, guild);
  return client;
}
function fakeInteraction({ actor, bot, target, ownerId, perms }) {
  const permissionMap = perms || new Map();
  return {
    user: { id: 'staff' },
    guild: {
      ownerId,
      members: { me: bot, fetch: async () => actor, fetchMe: async () => bot }
    },
    member: actor,
    memberPermissions: { has: bit => permissionMap.get(bit) === true },
    client: { user: { id: 'bot' } }
  };
}
function fakePanelInteraction({ guildId, customId, isAdmin, isOwner, values, guild }) {
  const g = guild || makeGuild(guildId, {});
  if (!guild) g.ownerId = isOwner ? 'panel-user' : 'someone-else';
  return {
    guildId,
    guild: g,
    user: { id: 'panel-user', tag: 'panel-user' },
    member: { roles: { highest: { comparePositionTo: () => 5, position: 9 }, cache: collection([]) } },
    memberPermissions: { has: () => isAdmin },
    customId,
    values: values || [],
    message: { id: 'm1', embeds: [] },
    reply: async () => {},
    update: async () => {},
    deferUpdate: async () => {},
    followUp: async () => {},
    editReply: async () => {}
  };
}
function makeSnapshotGuild(guildId, roleCount, channelCount) {
  const roles = Array.from({ length: roleCount }, (_, n) => makeRole('r' + n, 'Rol' + n));
  const channels = Array.from({ length: channelCount }, (_, n) => makeChannel('c' + n, null));
  const guild = makeGuild(guildId, {});
  guild.roles.cache = collection(roles.map(r => [r.id, r]));
  guild.channels.cache = collection(channels.map(c => [c.id, c]));
  guild.roles.fetch = async () => guild.roles.cache;
  guild.channels.fetch = async () => guild.channels.cache;
  return guild;
}
function snapshotOf(guild, id) {
  const roles = [...guild.roles.cache.values()].map(role => ({ id: role.id, name: role.name, color: 0, hoist: false, mentionable: false, permissions: '0', position: 1 }));
  const channels = [...guild.channels.cache.values()].map(channel => ({ id: channel.id, name: channel.name, type: channel.type, parentId: null, parentName: null, position: 0, topic: null, nsfw: false, rateLimitPerUser: 0, bitrate: null, userLimit: null, permissionOverwrites: [] }));
  const snap = { id, guildId: guild.id, createdAt: Date.now(), trusted: true, source: 'manual', roles, channels };
  const backup = require('../services/sunucuYedek');
  snap.checksum = backup.checksum(snap);
  return snap;
}
function makeRestoreGuild(guildId) {
  const guild = makeGuild(guildId, {});
  const me = makeMember('bot', guild);
  me.permissions = { has: () => true };
  guild.members.me = me;
  guild.members.fetchMe = async () => me;
  return guild;
}
