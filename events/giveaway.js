'use strict';
const { EmbedBuilder } = require('discord.js');
const { emoji, polish } = require('../utils/brand');

function cleanPrize(value) {
  return String(value || 'Ödül').replace(/@(everyone|here)/gi, '@\u200b$1').replace(/<@[!&]?\d+>/g, 'üye').slice(0, 180);
}
async function finish(guild, data, client, force = false) {
  if (!data || data.ended || (!force && Date.now() < data.endAt)) return false;
  if (data.guildId && data.guildId !== guild.id) return false;
  const channel = await guild.channels.fetch(data.channelId).catch(() => null);
  const message = channel?.isTextBased() ? await channel.messages.fetch(data.messageId).catch(() => null) : null;
  const entries = [...new Set(data.entries || [])];
  const participantCount = entries.length;
  const winners = [];
  const winnerCount = Math.min(Math.max(Number(data.winners) || 1, 1), 10);
  while (entries.length && winners.length < Math.min(winnerCount, entries.length)) {
    const index = Math.floor(Math.random() * entries.length);
    winners.push(entries.splice(index, 1)[0]);
  }
  data.ended = true;
  data.winnerIds = winners;
  await client.storage.set(guild.id, 'giveaway:' + data.messageId, data);
  if (message) {
    const prize = cleanPrize(data.prize);
    const e = EmbedBuilder.from(message.embeds[0] || new EmbedBuilder()).setColor(0x35B779).setTitle(emoji(client, 'cevrimici', '') + ' ÇEKİLİŞ TAMAMLANDI').setDescription('**Ödül:** ' + prize + '\n**Katılımcı:** ' + participantCount + '\n**Kazanan:** ' + (winners.length ? winners.map(id => '<@' + id + '>').join(', ') : 'Yeterli katılımcı yok.')).setTimestamp();
    await message.edit({ embeds: polish(client, [e]), components: [] }).catch(() => {});
    if (winners.length) await channel.send({ content: emoji(client, 'cevrimici', '') + ' Tebrikler ' + winners.map(id => '<@' + id + '>').join(', ') + '. **' + prize + '** kazandın.', allowedMentions: { users: winners } }).catch(() => {});
  }
  return true;
}
async function sweep(client) {
  for (const guild of client.guilds.cache.values()) {
    const settings = client.storage.getAll(guild.id).settings;
    for (const [key, data] of Object.entries(settings)) {
      if (!key.startsWith('giveaway:') || !data || data.ended || Date.now() < data.endAt) continue;
      try { await finish(guild, data, client); }
      catch (error) { console.error('[MARVEX] Çekiliş bitirilemedi:', guild.id, data.messageId, error); }
    }
  }
}
module.exports = { finish, sweep, cleanPrize };
