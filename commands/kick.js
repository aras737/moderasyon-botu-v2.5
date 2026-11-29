/**
 * /kick — üyeyi sunucudan atar.
 * Yetki + rol hiyerarşisi doğrulaması utils/guvenlik.js üzerinden yapılır.
 */
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { hedefUyeyiCoz, cezaYetkiKontrol } = require('../utils/guvenlik');
const { basariEmbed, hataEmbed, logEmbed } = require('../utils/embeds');
const { ayarGetir } = require('../utils/db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Bir üyeyi sunucudan atar.')
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Atılacak üye')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Atılma sebebi')),

    requiredPerms: [PermissionFlagsBits.KickMembers],

    async execute(interaction) {
        await interaction.deferReply();

        const hedef = await hedefUyeyiCoz(interaction);
        const kontrol = await cezaYetkiKontrol(interaction, hedef);
        if (!kontrol.ok) {
            return interaction.editReply({ embeds: [hataEmbed('Yetkisiz İşlem', kontrol.hata)] });
        }

        const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

        try {
            await hedef.kick(`${interaction.user.tag}: ${sebep}`);
        } catch (error) {
            console.error('[KICK] Atma başarısız:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Kick Uygulanamadı', `Discord API hatası: ${error.message}`)]
            });
        }

        await interaction.editReply({
            embeds: [basariEmbed('Üye Atıldı',
                `**${hedef.user.tag}** (\`${hedef.id}\`) sunucudan atıldı.\n**Sebep:** ${sebep}`)]
        });

        // Log kanalı
        try {
            const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
            if (logKanalId) {
                const kanal = await interaction.client.channels.fetch(logKanalId).catch(() => null);
                if (kanal?.isTextBased?.()) {
                    await kanal.send({
                        embeds: [logEmbed('Kick Logu',
                            `**Atılan:** ${hedef.user.tag} (\`${hedef.id}\`)\n` +
                            `**Yetkili:** ${interaction.user.tag} (\`${interaction.user.id}\`)\n` +
                            `**Sebep:** ${sebep}`)]
                    });
                }
            }
        } catch (error) {
            console.error('[KICK] Log gönderilemedi:', error.message);
        }
    }
};
