/**
 * /sunucu-bilgi — sunucu özet bilgilerini gösterir.
 */
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { MARVEX_COLOR } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sunucu-bilgi')
        .setDescription('Sunucunun özet bilgilerini gösterir.'),

    requiredPerms: [],

    async execute(interaction) {
        await interaction.deferReply();

        const guild = interaction.guild;
        const kanallar = guild.channels.cache;
        const metin = kanallar.filter(k => k.type === 0).size;
        const ses = kanallar.filter(k => k.type === 2).size;
        const kategori = kanallar.filter(k => k.type === 4).size;

        const embed = new EmbedBuilder()
            .setTitle(`🏰 ${guild.name}`)
            .setThumbnail(guild.iconURL({ size: 256 }))
            .setColor(MARVEX_COLOR)
            .setFooter({ text: `MARVEX • ${guild.id}` })
            .setTimestamp()
            .addFields(
                { name: '👑 Sunucu Sahibi', value: `<@${guild.ownerId}>`, inline: true },
                { name: '👥 Üye Sayısı', value: `${guild.memberCount}`, inline: true },
                { name: '📅 Kuruluş', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
                { name: '💬 Kanallar', value: `Metin: ${metin} • Ses: ${ses} • Kategori: ${kategori}`, inline: true },
                { name: '🏷️ Roller', value: `${guild.roles.cache.size}`, inline: true },
                { name: '🚀 Seviye', value: `${guild.premiumTier != null ? guild.premiumTier : '0'} (${guild.premiumSubscriptionCount || 0} boost)`, inline: true }
            );

        await interaction.editReply({ embeds: [embed] });
    }
};
