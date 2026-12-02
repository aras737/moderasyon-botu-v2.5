'use strict';
const { emoji } = require('../utils/brand');
const { classifyContent } = require('./automod');
const cooldowns = new Map();
function needed(level) { return 100 + (level * level * 35); }
async function handle(message, client) {
  if (!message.guild || message.author.bot || !message.content?.trim()) return;
  const config = { ...(client.storage.get(message.guild.id, 'automod', {}) || {}) };
  if (message.channel.id === client.storage.get(message.guild.id, 'linkKanal')) config.link = false;
  if (classifyContent(message.content, config)) return;
  const key = message.guild.id + ':' + message.author.id;
  const now = Date.now();
  if ((cooldowns.get(key) || 0) > now) return;
  cooldowns.set(key, now + 60000);
  if (cooldowns.size > 20000) for (const [id, until] of cooldowns) if (until <= now) cooldowns.delete(id);
  let leveled = false;
  let level = 0;
  await client.storage.update(message.guild.id, 'xpData', current => {
    const all = current && typeof current === 'object' ? current : {};
    const row = all[message.author.id] || { xp: 0, level: 0, total: 0 };
    const gain = 15 + Math.floor(Math.random() * 11);
    row.xp += gain;
    row.total += gain;
    while (row.xp >= needed(row.level)) { row.xp -= needed(row.level); row.level++; leveled = true; }
    all[message.author.id] = row;
    level = row.level;
    return all;
  });
  if (leveled && client.storage.get(message.guild.id, 'levelNotice', true)) {
    await message.channel.send({ content: emoji(client, 'cevrimici', '') + ' <@' + message.author.id + '> seviye atladı. Yeni seviyen: **' + level + '**', allowedMentions: { users: [message.author.id] } }).catch(() => {});
  }
}
module.exports = { handle, needed };
