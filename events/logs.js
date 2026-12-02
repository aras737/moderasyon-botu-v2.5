'use strict';
const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { COLORS, emoji, polish } = require('../utils/brand');

async function emit(guild, client, title, description, kind = 'info') {
  if (!guild) return;
  const id = client.storage.get(guild.id, 'logKanal');
  if (!id) return;
  const channel = await guild.channels.fetch(id).catch(() => null);
  const me = guild.members?.me;
  if (!channel?.isTextBased() || !me || !channel.permissionsFor(me)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    if (channel) console.error('[MARVEX LOG] Kayıt kanalına yazılamıyor:', guild.id, id);
    return;
  }
  const icon = kind === 'danger' ? emoji(client, 'yasaklandi', '') : kind === 'success' ? emoji(client, 'cevrimici', '') : emoji(client, 'koruma1', '');
  const e = new EmbedBuilder().setColor(kind === 'danger' ? COLORS.danger : kind === 'success' ? COLORS.success : kind === 'warning' ? COLORS.warning : COLORS.primary).setAuthor({ name: 'MARVEX • Denetim kaydı', iconURL: client.user.displayAvatarURL() }).setTitle(icon + ' ' + title).setDescription(String(description || 'Detay yok.').slice(0, 4000)).setFooter({ text: guild.name + ' • MARVEX Log Sistemi' }).setTimestamp();
  await channel.send({ embeds: polish(client, [e]), allowedMentions: { parse: [] } }).catch(error => console.error('[MARVEX LOG]', error.message));
}
function roleDiff(oldMember, newMember) {
  const before = new Set(oldMember.roles.cache.keys());
  const after = new Set(newMember.roles.cache.keys());
  const added = [...after].filter(id => !before.has(id)).map(id => '<@&' + id + '>');
  const removed = [...before].filter(id => !after.has(id)).map(id => '<@&' + id + '>');
  return { added, removed };
}
module.exports = {
  emit,
  ban: (ban, client) => emit(ban.guild, client, 'Üye yasaklandı', (ban.user?.tag || 'bilinmeyen') + '\n`' + (ban.user?.id || '?') + '`', 'danger'),
  member: (oldMember, newMember, client) => {
    if (oldMember.communicationDisabledUntilTimestamp !== newMember.communicationDisabledUntilTimestamp) {
      emit(newMember.guild, client, newMember.communicationDisabledUntilTimestamp ? 'Zaman aşımı uygulandı' : 'Zaman aşımı kaldırıldı', (newMember.user?.tag || newMember.id) + ' • ' + (newMember.communicationDisabledUntilTimestamp ? '<t:' + Math.floor(newMember.communicationDisabledUntilTimestamp / 1000) + ':R>' : 'Susturma kaldırıldı'), newMember.communicationDisabledUntilTimestamp ? 'warning' : 'success');
    }
    const diff = roleDiff(oldMember, newMember);
    if (diff.added.length || diff.removed.length) {
      emit(newMember.guild, client, 'Üye rolleri değişti', (newMember.user?.tag || newMember.id) + '\nEklenen: ' + (diff.added.join(', ') || 'yok') + '\nAlınan: ' + (diff.removed.join(', ') || 'yok'), 'info');
    }
  },
  message: (message, client) => {
    if (!message.guild || message.author?.bot) return;
    const content = String(message.content || '[Mesaj içeriği yok veya önbellekte bulunamadı]').replace(/[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,}/g, '[gizli-jeton]');
    emit(message.guild, client, 'Mesaj silindi', (message.author?.tag || 'Bilinmeyen') + ' • ' + (message.channel?.toString() || 'kanal') + '\n' + content.slice(0, 900));
  },
  channel: (channel, client, kind) => emit(channel.guild, client, kind, '#' + channel.name + ' (`' + channel.id + '`)', kind === 'Kanal silindi' ? 'danger' : 'info')
};
