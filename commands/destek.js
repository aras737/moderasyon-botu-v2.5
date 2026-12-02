'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { COLORS, emoji, reply, polish } = require('../utils/brand');
const { dangerousStaffRole } = require('../utils/permissions');
const { ticketOwner } = require('../events/buttons');
module.exports = {
  data: new SlashCommandBuilder().setName('destek').setDescription('Ticket sistemini yönetir').addSubcommand(s => s.setName('kur').setDescription('Destek paneli gönderir').addChannelOption(o => o.setName('kanal').setDescription('Panelin gönderileceği kanal').addChannelTypes(ChannelType.GuildText).setRequired(true)).addRoleOption(o => o.setName('yetkili-rol').setDescription('Ticketları görebilecek destek rolü'))).addSubcommand(s => s.setName('kapat').setDescription('Bulunduğun ticket kanalını kapatır')),
  async execute(i) {
    if (!i.guild) return reply(i, 'Bu komut yalnızca sunucuda kullanılabilir.');
    if (i.options.getSubcommand() === 'kur') {
      if (!i.memberPermissions.has(PermissionFlagsBits.ManageGuild) && i.user.id !== i.guild.ownerId) return reply(i, 'Panel kurmak için Sunucuyu Yönet yetkisi gerekir.');
      if (!i.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) return reply(i, 'MARVEX rolünde Kanalları Yönet yetkisi yok.');
      const channel = i.options.getChannel('kanal', true);
      const role = i.options.getRole('yetkili-rol');
      if (role && dangerousStaffRole(role)) return reply(i, 'Destek rolü yönetici yetkisi taşıyamaz.');
      const perms = channel.permissionsFor(i.guild.members.me);
      if (!perms?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return reply(i, 'MARVEX bu kanala panel gönderemiyor.');
      await i.client.storage.set(i.guildId, 'destekRol', role?.id || null);
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket-open:' + i.guildId).setLabel('Destek talebi oluştur').setEmoji(emoji(i.client, 'n_id')).setStyle(ButtonStyle.Secondary));
      const e = new EmbedBuilder().setColor(COLORS.primary).setAuthor({ name: 'MARVEX • DESTEK MERKEZİ', iconURL: i.client.user.displayAvatarURL() }).setTitle('Nasıl yardımcı olabiliriz?').setDescription('Destek ekibine özel bir kanal açmak için aşağıdaki düğmeye dokun.\n\nSorununu kısaca hazırla ve yalnızca gerekli bilgileri paylaş.').addFields({ name: 'Gizlilik', value: 'Destek kanalını yalnızca sen ve yetkili ekip görebilir.' }, { name: 'Hızlı destek', value: 'Talebin açıldığında ekip bilgilendirilir.' }).setFooter({ text: i.guild.name + ' • MARVEX Ticket Sistemi' }).setTimestamp();
      await channel.send({ embeds: polish(i.client, [e]), components: [row] });
      return reply(i, { embeds: [new EmbedBuilder().setColor(COLORS.success).setDescription(emoji(i.client, 'cevrimici') + ' Destek paneli ' + channel + ' kanalına kuruldu.')] });
    }
    const settings = i.client.storage.getAll(i.guildId).settings;
    const owner = ticketOwner(settings, i.channelId);
    const staffRole = i.client.storage.get(i.guildId, 'destekRol');
    const isStaff = Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageChannels) || (staffRole && i.member?.roles?.cache?.has(staffRole)));
    if (!owner || (owner !== i.user.id && !isStaff)) return reply(i, 'Bu kanal kayıtlı bir destek talebi değil veya kapatma yetkin yok.');
    await i.reply({ content: 'Ticket kapatılıyor.', ephemeral: true });
    await i.client.storage.set(i.guildId, 'ticket:' + owner, null);
    setTimeout(() => i.channel.delete('Ticket kapatıldı').catch(() => {}), 1200);
  }
};
