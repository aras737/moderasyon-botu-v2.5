'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marvex-test-'));
  try {
    process.env.DATA_DIR = dir;
    const storagePath = require.resolve('../services/storage');
    delete require.cache[storagePath];
    let storage = require('../services/storage');
    await storage.set('guild-test', 'enabled', true);
    const first = await storage.addCase('guild-test', { type: 'WARN', targetId: 'user-1', moderatorId: 'staff-1', reason: 'test' });
    const second = await storage.addCase('guild-test', { type: 'BAN', targetId: 'user-1', moderatorId: 'staff-1', reason: 'test' });
    assert.equal(first.id, 1);
    assert.equal(second.id, 2);
    assert.equal(storage.getCases('guild-test', { targetId: 'user-1' }).length, 2);
    assert.equal(await storage.deleteCase('guild-test', 1, 'WARN'), true);
    assert.equal(await storage.deleteCase('guild-test', 1, 'WARN'), false);
    await storage.flush();
    delete require.cache[storagePath];
    storage = require('../services/storage');
    assert.equal(storage.get('guild-test', 'enabled'), true);
    assert.equal(storage.getCases('guild-test').length, 1);

    const { classifyContent, evaluateSpam, SPAM_LIMIT } = require('../events/automod');
    assert.equal(classifyContent('Bak https://example.com', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('www.example.com', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('example.com/test', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('example[.]com', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('example dot com', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('h t t p s : / / example.com', {}), 'İzinsiz bağlantı');
    assert.equal(classifyContent('discord dot gg / invitecode', {}), 'Discord sunucu daveti');
    assert.equal(classifyContent('discord.gg/test123', {}), 'Discord sunucu daveti');
    assert.equal(classifyContent('normal mesaj', { link: true, invite: true }), null);
    assert.equal(classifyContent('BU ÇOK ÖNEMLİ BİR MESAJDIR', { caps: true }), 'Aşırı büyük harf kullanımı');
    let spamRows=[]; for(let n=0;n<SPAM_LIMIT;n++) spamRows=evaluateSpam(spamRows,1000+n,'tekrar').rows;
    assert.equal(evaluateSpam(spamRows,1007,'tekrar').triggered,true);

    const { moderate } = require('../utils/permissions');
    const role = {};
    let actorFetched = false;
    const actor = { roles: { highest: { comparePositionTo: () => 1 } } };
    const bot = { id: 'bot-id', permissions: { has: () => true }, roles: { highest: { comparePositionTo: () => 1 } } };
    const target = { id: 'target-id', roles: { highest: role }, bannable: true, kickable: true, moderatable: true };
    const interaction = {
      user: { id: 'staff-id' }, guild: { ownerId: 'owner-id', members: {
        me: bot,
        fetch: async id => { actorFetched = id === 'staff-id'; return actor; }
      } },
      member: { roles: ['role-id'] },
      memberPermissions: { has: () => true }
    };
    assert.equal((await moderate(interaction, target, 'ban')).ok, true);
    assert.equal(actorFetched, true);
    const hierarchyTarget = { ...target, roles: { highest: {} } };
    const hierarchyActor = { roles: { highest: { comparePositionTo: () => 0 } } };
    interaction.guild.members.fetch = async () => hierarchyActor;
    assert.equal((await moderate(interaction, hierarchyTarget, 'ban')).ok, false);

    const { needed } = require('../events/xp');
    assert.ok(needed(1) > needed(0) && needed(5) > needed(4));

    const { evaluateBurst, ACTION_RULES } = require('../events/guard');
    const { overwritePayload } = require('../services/sunucuYedek');
    const overwriteGuild={id:'everyone',roles:{cache:new Map([['role-new',{}]])},members:{cache:new Map([['user-1',{}]])}};
    const mapped=overwritePayload(overwriteGuild,null,{permissionOverwrites:[{id:'role-old',type:0,allow:'8',deny:'0'},{id:'missing',type:0,allow:'0',deny:'8'},{id:'user-1',type:1,allow:'1',deny:'0'}]},new Map([['role-old','role-new'],['everyone','everyone']]));
    assert.equal(mapped.length,2);
    assert.equal(mapped[0].id,'role-new');
    assert.equal(mapped[1].id,'user-1');
    const { AuditLogEvent } = require('discord.js');
    const channelDelete = ACTION_RULES.get(AuditLogEvent.ChannelDelete);
    assert.ok(channelDelete);
    assert.equal(evaluateBurst([1000, 1500], 2000, channelDelete).triggered, true);
    assert.equal(evaluateBurst([1000], 2000, channelDelete).triggered, false);
    assert.equal(channelDelete.limit, 3);
    const roleCreate = ACTION_RULES.get(AuditLogEvent.RoleCreate);
    assert.equal(evaluateBurst([1000], 2000, roleCreate).triggered, false);

    const { evaluateJoinBurst, RAID_LIMIT } = require('../events/member');
    assert.equal(evaluateJoinBurst(Array(RAID_LIMIT - 1).fill(1000), 2000).triggered, true);
    assert.equal(evaluateJoinBurst([], 2000).triggered, false);

    console.log('OK: storage, AutoMod bağlantı/davet/büyük harf/spam testleri, XP, Anti-Nuke ve Anti-Raid testleri geçti.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
