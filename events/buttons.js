'use strict';
const { PermissionFlagsBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { polish, emoji } = require('../utils/brand');
const { dangerousStaffRole } = require('../utils/permissions');

const opening = new Set();
const closing = new Set();

function ticketName(user) {
  const base = String(user.username || 'uye').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'uye';
  return 'destek-' + base + '-' + String(user.id).slice(-4);
}
function ticketOwner(settings, channelId) {
  return Object.entries(settings || {}).find(([key, value]) => key.startsWith('ticket:') && value === channelId)?.[0]?.slice(7) || null;
}
function canCloseTicket({ userId, ownerId, isStaff, mapped }) {
  if (!mapped || !ownerId) return false;
  return userId === ownerId || Boolean(isStaff);
}
async function onInteraction(i, client) {
  if (!i.guild || !i.guildId) return i.reply({ content: 'Bu işlem yalnızca sunucuda kullanılabilir.', ephemeral: true }).catch(() => {});
  if (i.customId.startsWith('panel-') || i.customId.startsWith('panel-nav:')) return require('../commands/panel').handle(i, client);
  const [kind, guildId] = i.customId.split(':');
  if (guildId !== i.guildId) return i.reply({ content: 'Bu panel başka bir sunucuya ait.', ephemeral: true });
  if (kind === 'giveaway-enter') {
    if (i.user.bot) return i.reply({ content: 'Bot hesapları çekilişe katılamaz.', ephemeral: true });
    const key = 'giveaway:' + i.message.id;
    let status = 'missing';
    await client.storage.update(guildId, key, current => {
      if (!current || current.ended || (current.guildId && current.guildId !== guildId)) { status = 'missing'; return current; }
      const entries = Array.isArray(current.entries) ? current.entries : [];
      if (entries.includes(i.user.id)) { status = 'dup'; return { ...current, entries }; }
      if (entries.length >= 5000) { status = 'full'; return { ...current, entries }; }
      status = 'ok';
      return { ...current, entries: entries.concat(i.user.id) };
    });
    if (status === 'dup') return i.reply({ content: 'Bu çekilişe zaten katıldın.', ephemeral: true });
    if (status === 'full') return i.reply({ content: 'Çekiliş katılımcı sınırına ulaştı.', ephemeral: true });
    if (status !== 'ok') return i.reply({ content: 'Bu çekiliş sona ermiş veya artık aktif değil.', ephemeral: true });
    return i.reply({ content: emoji(client, 'kagit', '') + ' Çekilişe katıldın.', ephemeral: true });
  }
  if (kind === 'suggest-approve' || kind === 'suggest-reject') {
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageMessages) && !i.memberPermissions?.has(PermissionFlagsBits.ManageGuild) && i.user.id !== i.guild.ownerId) return i.reply({ content: 'Önerileri değerlendirmek için Mesajları Yönet veya Sunucuyu Yönet yetkisi gerekir.', ephemeral: true });
    if (!i.message.embeds[0]) return i.reply({ content: 'Öneri mesajı okunamadı.', ephemeral: true });
    const approved = kind === 'suggest-approve';
    const fieldCount = i.message.embeds[0].fields?.length ?? i.message.embeds[0].data?.fields?.length ?? 0;
    const updated = EmbedBuilder.from(i.message.embeds[0]).setColor(approved ? 0x35B779 : 0xE05252);
    if (fieldCount < 25) updated.addFields({ name: 'Karar', value: (approved ? 'Kabul edildi' : 'Reddedildi') + ' • ' + i.user.tag });
    return i.update({ embeds: polish(client, [updated]), components: [] });
  }
  if (kind === 'ticket-open') {
    const userId = i.user.id;
    const lock = guildId + ':' + userId;
    if (opening.has(lock)) return i.reply({ content: 'Talebin hazırlanıyor, lütfen bekle.', ephemeral: true });
    opening.add(lock);
    try {
      const me = i.guild.members.me;
      if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) return i.reply({ content: 'MARVEX rolünde Kanalları Yönet yetkisi yok.', ephemeral: true });
      const existing = client.storage.get(guildId, 'ticket:' + userId);
      if (existing && await i.guild.channels.fetch(existing).catch(() => null)) return i.reply({ content: 'Zaten açık bir destek talebin var: <#' + existing + '>', ephemeral: true });
      const staffRoleId = client.storage.get(guildId, 'destekRol');
      const staffRole = staffRoleId ? await i.guild.roles.fetch(staffRoleId).catch(() => null) : null;
      if (staffRole && dangerousStaffRole(staffRole)) return i.reply({ content: 'Destek rolü yönetici yetkisi taşıyor. Güvenli bir rol seçilmeden talep açılamaz.', ephemeral: true });
      const overwrites = [
        { id: i.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: userId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
        { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels] }
      ];
      if (staffRole) overwrites.push({ id: staffRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
      const channel = await i.guild.channels.create({ name: ticketName(i.user), type: ChannelType.GuildText, permissionOverwrites: overwrites, reason: 'MARVEX destek talebi' });
      await client.storage.set(guildId, 'ticket:' + userId, channel.id);
      const closeRow = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket-close:' + guildId).setLabel('Talebi kapat').setEmoji(emoji(client, 'koruma1', '')).setStyle(ButtonStyle.Danger));
      const e = new EmbedBuilder().setColor(0xAEB7C2).setTitle(emoji(client, 'n_id', '') + ' Destek talebin açıldı').setDescription('Merhaba <@' + userId + '>. Sorununu bu kanala yaz. Destek ekibi seninle ilgilenecek.').setFooter({ text: 'MARVEX • Destek Merkezi' }).setTimestamp();
      await channel.send({ content: staffRole ? '<@&' + staffRole.id + '>' : '', embeds: polish(client, [e]), components: [closeRow], allowedMentions: { parse: [], roles: staffRole ? [staffRole.id] : [] } });
      return i.reply({ content: 'Destek kanalın oluşturuldu: ' + channel, ephemeral: true });
    } finally { opening.delete(lock); }
  }
  if (kind === 'ticket-close') {
    const lock = guildId + ':' + i.channelId;
    if (closing.has(lock)) return i.reply({ content: 'Bu talep zaten kapatılıyor.', ephemeral: true });
    const settings = client.storage.getAll(guildId).settings;
    const owner = ticketOwner(settings, i.channelId);
    const staffRole = client.storage.get(guildId, 'destekRol');
    const isStaff = Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageChannels) || (staffRole && i.member?.roles?.cache?.has(staffRole)));
    if (!canCloseTicket({ userId: i.user.id, ownerId: owner, isStaff, mapped: Boolean(owner) })) return i.reply({ content: 'Bu ticketı kapatmaya yetkin yok.', ephemeral: true });
    closing.add(lock);
    await i.reply({ content: emoji(client, 'koruma1', '') + ' Destek talebi kapatılıyor.', ephemeral: true });
    await client.storage.set(guildId, 'ticket:' + owner, null);
    setTimeout(() => i.channel?.delete('MARVEX ticket kapatıldı').catch(() => {}).finally(() => closing.delete(lock)), 1500);
    return;
  }
  return i.reply({ content: 'Geçersiz panel işlemi.', ephemeral: true });
}
module.exports = onInteraction;
module.exports.canCloseTicket = canCloseTicket;
module.exports.ticketName = ticketName;
module.exports.ticketOwner = ticketOwner;
