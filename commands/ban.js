/**
 * /ban — üyeyi sunucudan yasaklar.
 * Yetki + rol hiyerarşisi doğrulaması utils/guvenlik.js üzerinden yapılır.
 */
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { hedefUyeyiCoz, cezaYetkiKontrol } = require('../utils/guvenlik');
const { basariEmbed, hataEmbed, logEmbed } = require('../utils/embeds');
const { ayarGetir } = require('../utils/db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bir üyeyi sunucudan yasaklar.')
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Yasaklanacak üye')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Yasaklama sebebi'))
        .addIntegerOption(option => option
            .setName('mesaj-sil')
            .setDescription('Son N saatteki mesajları sil (0-168)')
            .setMinValue(0)
            .setMaxValue(168)),

    requiredPerms: [PermissionFlagsBits.BanMembers],

    async execute(interaction) {
        await interaction.deferReply();

        const hedef = await hedefUyeyiCoz(interaction);
        const kontrol = await cezaYetkiKontrol(interaction, hedef);
        if (!kontrol.ok) {
            return interaction.editReply({ embeds: [hataEmbed('Yetkisiz İşlem', kontrol.hata)] });
        }

        const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';
        const mesajSilSaat = interaction.options.getInteger('mesaj-sil') || 0;

        try {
            await interaction.guild.members.ban(hedef, {
                reason: `${interaction.user.tag}: ${sebep}`,
                deleteMessageSeconds: mesajSilSaat > 0 ? mesajSilSaat * 3600 : undefined
            });
        } catch (error) {
            console.error('[BAN] Yasaklama başarısız:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Ban Uygulanamadı', `Discord API hatası: ${error.message}`)]
            });
        }

        await interaction.editReply({
            embeds: [basariEmbed('Üye Yasaklandı',
                `**${hedef.user.tag}** (\`${hedef.id}\`) sunucudan yasaklandı.\n**Sebep:** ${sebep}`)]
        });

        // Log kanalı
        try {
            const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
            if (logKanalId) {
                const kanal = await interaction.client.channels.fetch(logKanalId).catch(() => null);
                if (kanal?.isTextBased?.()) {
                    await kanal.send({
                        embeds: [logEmbed('Ban Logu',
                            `**Yasaklanan:** ${hedef.user.tag} (\`${hedef.id}\`)\n` +
                            `**Yetkili:** ${interaction.user.tag} (\`${interaction.user.id}\`)\n` +
                            `**Sebep:** ${sebep}\n` +
                            `**Silinen mesajlar:** ${mesajSilSaat > 0 ? mesajSilSaat + ' saat' : 'Yok'}`)]
                    });
                }
            }
        } catch (error) {
            console.error('[BAN] Log gönderilemedi:', error.message);
        }
    }
};
