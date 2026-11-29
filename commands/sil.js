/**
 * /sil — kanaldan toplu mesaj siler (2-100 arası, 14 günden eski olmayan).
 */
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { basariEmbed, hataEmbed } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sil')
        .setDescription('Bu kanaldan toplu mesaj siler.')
        .addIntegerOption(option => option
            .setName('adet')
            .setDescription('Silinecek mesaj sayısı (2-100)')
            .setRequired(true)
            .setMinValue(2)
            .setMaxValue(100)),

    requiredPerms: [PermissionFlagsBits.ManageMessages],

    async execute(interaction) {
        const adet = interaction.options.getInteger('adet', true);

        // bulkDelete 14 günden eski mesajlarda Discord API hatası verir.
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const silinenler = await interaction.channel.bulkDelete(adet, true);
            await interaction.editReply({
                embeds: [basariEmbed('Mesajlar Silindi',
                    `${silinenler.size} mesaj silindi (istenen: ${adet}). ` +
                    `14 günden eski mesajlar Discord kuralı gereği silinemez.`)]
            });
        } catch (error) {
            console.error('[SIL] Toplu silme başarısız:', error);
            await interaction.editReply({
                embeds: [hataEmbed('Silme Başarısız', `Discord API hatası: ${error.message}`)]
            });
        }
    }
};
