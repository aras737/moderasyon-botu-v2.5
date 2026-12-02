'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require('discord.js');
const { reply, COLORS, emoji, polish } = require('../utils/brand');
const { cleanPrize } = require('../events/giveaway');
module.exports = {
  data: new SlashCommandBuilder().setName('cekilis').setDescription('Çekiliş başlatır ve yönetir')
    .addSubcommand(s => s.setName('baslat').setDescription('Yeni çekiliş oluşturur').addChannelOption(o => o.setName('kanal').setDescription('Çekiliş kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true)).addStringOption(o => o.setName('odul').setDescription('Çekiliş ödülü').setMaxLength(180).setRequired(true)).addIntegerOption(o => o.setName('dakika').setDescription('Süre (dakika)').setMinValue(1).setMaxValue(10080).setRequired(true)).addIntegerOption(o => o.setName('kazanan').setDescription('Kazanan sayısı').setMinValue(1).setMaxValue(10)))
    .addSubcommand(s => s.setName('bitir').setDescription('Çekilişi hemen bitirir').addStringOption(o => o.setName('mesaj').setDescription('Çekiliş mesaj ID').setRequired(true).setMinLength(17).setMaxLength(22))),
  async execute(i) {
    if (!i.guild) return reply(i, 'Bu komut yalnızca sunucuda kullanılabilir.');
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild) && i.user.id !== i.guild.ownerId) return reply(i, 'Çekiliş yönetimi için Sunucuyu Yönet yetkisi gerekir.');
    if (i.options.getSubcommand() === 'baslat') {
      const channel = i.options.getChannel('kanal', true);
      const me = i.guild.members.me;
      if (!me || !channel.permissionsFor(me)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return reply(i, 'MARVEX bu kanala çekiliş gönderemiyor.');
      const prize = cleanPrize(i.options.getString('odul', true));
      const minutes = i.options.getInteger('dakika', true);
      const winners = i.options.getInteger('kazanan') || 1;
      const endAt = Date.now() + minutes * 60000;
      const e = new EmbedBuilder().setColor(COLORS.primary).setTitle(emoji(i.client, 'elner_tarih') + ' MARVEX ÇEKİLİŞİ').setDescription('**Ödül:** ' + prize + '\n**Kazanan sayısı:** ' + winners + '\n**Bitiş:** <t:' + Math.floor(endAt / 1000) + ':R>\n\nKatılmak için aşağıdaki düğmeye bas.').setFooter({ text: 'MARVEX • Çekiliş sistemi' }).setTimestamp();
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('giveaway-enter:' + i.guildId).setLabel('Çekilişe katıl').setEmoji(emoji(i.client, 'kagit')).setStyle(ButtonStyle.Success));
      const message = await channel.send({ embeds: polish(i.client, [e]), components: [row], allowedMentions: { parse: [] } });
      await i.client.storage.set(i.guildId, 'giveaway:' + message.id, { guildId: i.guildId, messageId: message.id, channelId: channel.id, prize, winners, endAt, hostId: i.user.id, entries: [], ended: false });
      return reply(i, 'Çekiliş oluşturuldu: ' + message.url);
    }
    const id = i.options.getString('mesaj', true);
    if (!/^\d{17,22}$/.test(id)) return reply(i, 'Mesaj kimliği geçersiz.');
    const data = i.client.storage.get(i.guildId, 'giveaway:' + id);
    if (!data || data.guildId !== i.guildId) return reply(i, 'Bu mesaj kimliği ile eşleşen çekiliş bulunamadı.');
    await require('../events/giveaway').finish(i.guild, data, i.client, true);
    return reply(i, 'Çekiliş sonlandırıldı.');
  }
};
