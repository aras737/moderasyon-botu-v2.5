'use strict';
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { reply, COLORS, emoji, polish } = require('../utils/brand');
module.exports = {
  data: new SlashCommandBuilder().setName('oneri').setDescription('Öneri kanalına bir öneri gönderir').addStringOption(o => o.setName('metin').setDescription('Önerin').setMinLength(8).setMaxLength(1500).setRequired(true)),
  async execute(i) {
    if (!i.guild) return reply(i, 'Bu komut yalnızca sunucuda kullanılabilir.');
    const id = i.client.storage.get(i.guildId, 'oneriKanal');
    const channel = id ? await i.guild.channels.fetch(id).catch(() => null) : null;
    if (!channel?.isTextBased()) return reply(i, 'Öneri kanalı ayarlanmamış. Yönetici /panel içinden topluluk bölümünü açmalı.');
    const text = i.options.getString('metin', true).replace(/@(everyone|here)/gi, '@\u200b$1');
    const e = new EmbedBuilder().setColor(COLORS.info).setTitle('Yeni sunucu önerisi').setDescription(text).addFields({ name: 'Gönderen', value: i.user.tag, inline: true }, { name: 'Durum', value: 'Değerlendirme bekliyor', inline: true }).setFooter({ text: 'MARVEX • Öneri sistemi' }).setTimestamp();
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('suggest-approve:' + i.guildId).setLabel('Kabul et').setEmoji(emoji(i.client, 'cevrimici')).setStyle(ButtonStyle.Success), new ButtonBuilder().setCustomId('suggest-reject:' + i.guildId).setLabel('Reddet').setEmoji(emoji(i.client, 'yasaklandi')).setStyle(ButtonStyle.Danger));
    await channel.send({ embeds: polish(i.client, [e]), components: [row], allowedMentions: { parse: [] } });
    return reply(i, 'Önerin yetkililerin değerlendirmesi için gönderildi.');
  }
};
