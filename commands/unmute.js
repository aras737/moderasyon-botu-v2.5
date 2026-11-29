/**
 * /unmute — üyenin zaman aşımını (timeout) kaldırır.
 */
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { hedefUyeyiCoz, cezaYetkiKontrol } = require('../utils/guvenlik');
const { basariEmbed, hataEmbed, logEmbed } = require('../utils/embeds');
const { ayarGetir } = require('../utils/db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Susturulmuş bir üyenin yasağını kaldırır.')
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Susturması kaldırılacak üye')
            .setRequired(true)),

    requiredPerms: [PermissionFlagsBits.ModerateMembers],

    async execute(interaction) {
        await interaction.deferReply();

        const hedef = await hedefUyeyiCoz(interaction);
        if (!hedef) {
            return interaction.editReply({ embeds: [hataEmbed('Kullanıcı Bulunamadı', 'Bu kullanıcı sunucuda bulunamadı.')] });
        }

        if (!hedef.isCommunicationDisabled()) {
            return interaction.editReply({
                embeds: [hataEmbed('Zaten Susturulmamış', `**${hedef.user.tag}** şu anda susturulmamış.`)]
            });
        }

        const kontrol = await cezaYetkiKontrol(interaction, hedef);
        if (!kontrol.ok) {
            return interaction.editReply({ embeds: [hataEmbed('Yetkisiz İşlem', kontrol.hata)] });
        }

        try {
            await hedef.timeout(null, `${interaction.user.tag}: susturma kaldırıldı`);
        } catch (error) {
            console.error('[UNMUTE] Susturma kaldırılamadı:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Unmute Uygulanamadı', `Discord API hatası: ${error.message}`)]
            });
        }

        await interaction.editReply({
            embeds: [basariEmbed('Susturma Kaldırıldı', `**${hedef.user.tag}** (\`${hedef.id}\`) artık konuşabilir.`)]
        });

        // Log kanalı
        try {
            const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
            if (logKanalId) {
                const kanal = await interaction.client.channels.fetch(logKanalId).catch(() => null);
                if (kanal?.isTextBased?.()) {
                    await kanal.send({
                        embeds: [logEmbed('Unmute Logu',
                            `**Susturması kaldırılan:** ${hedef.user.tag} (\`${hedef.id}\`)\n` +
                            `**Yetkili:** ${interaction.user.tag} (\`${interaction.user.id}\`)`)]
                    });
                }
            }
        } catch (error) {
            console.error('[UNMUTE] Log gönderilemedi:', error.message);
        }
    }
};
