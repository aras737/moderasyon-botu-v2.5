/**
 * /mute — üyeye zaman aşımı (timeout) uygular.
 * Süre seçenekleri: 60 saniye ile 28 gün arası (Discord sınırı).
 */
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { hedefUyeyiCoz, cezaYetkiKontrol } = require('../utils/guvenlik');
const { basariEmbed, hataEmbed, logEmbed } = require('../utils/embeds');
const { ayarGetir } = require('../utils/db');

const SURELER = {
    '1dk': 60_000,
    '5dk': 5 * 60_000,
    '10dk': 10 * 60_000,
    '1sa': 60 * 60_000,
    '8sa': 8 * 60 * 60_000,
    '12sa': 12 * 60 * 60_000,
    '1g': 24 * 60 * 60_000,
    '3g': 3 * 24 * 60 * 60_000,
    '7g': 7 * 24 * 60 * 60_000,
    '14g': 14 * 24 * 60 * 60_000,
    '28g': 28 * 24 * 60 * 60_000
};

function sureYazdir(ms) {
    const saniye = Math.floor(ms / 1000);
    const gun = Math.floor(saniye / 86400);
    const saat = Math.floor((saniye % 86400) / 3600);
    const dakika = Math.floor((saniye % 3600) / 60);
    if (gun > 0) return `${gun} gün ${saat} saat`;
    if (saat > 0) return `${saat} saat ${dakika} dakika`;
    return `${dakika} dakika`;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Bir üyeyi geçici olarak susturur (timeout).')
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Susturulacak üye')
            .setRequired(true))
        .addStringOption(option => option
            .setName('sure')
            .setDescription('Susturma süresi')
            .setRequired(true)
            .addChoices(
                { name: '1 dakika', value: '1dk' },
                { name: '5 dakika', value: '5dk' },
                { name: '10 dakika', value: '10dk' },
                { name: '1 saat', value: '1sa' },
                { name: '8 saat', value: '8sa' },
                { name: '12 saat', value: '12sa' },
                { name: '1 gün', value: '1g' },
                { name: '3 gün', value: '3g' },
                { name: '7 gün', value: '7g' },
                { name: '14 gün', value: '14g' },
                { name: '28 gün', value: '28g' }
            ))
        .addStringOption(option => option
            .setName('sebep')
            .setDescription('Susturma sebebi')),

    requiredPerms: [PermissionFlagsBits.ModerateMembers],

    async execute(interaction) {
        await interaction.deferReply();

        const hedef = await hedefUyeyiCoz(interaction);
        const kontrol = await cezaYetkiKontrol(interaction, hedef);
        if (!kontrol.ok) {
            return interaction.editReply({ embeds: [hataEmbed('Yetkisiz İşlem', kontrol.hata)] });
        }

        const sureAnahtari = interaction.options.getString('sure', true);
        const sureMs = SURELER[sureAnahtari] || SURELER['1sa'];
        const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

        try {
            await hedef.timeout(sureMs, `${interaction.user.tag}: ${sebep}`);
        } catch (error) {
            console.error('[MUTE] Susturma başarısız:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Mute Uygulanamadı', `Discord API hatası: ${error.message}`)]
            });
        }

        const bitis = Math.floor((Date.now() + sureMs) / 1000);
        await interaction.editReply({
            embeds: [basariEmbed('Üye Susturuldu',
                `**${hedef.user.tag}** (\`${hedef.id}\`) ${sureYazdir(sureMs)} boyunca susturuldu.\n` +
                `**Bitiş:** <t:${bitis}:R>\n**Sebep:** ${sebep}`)]
        });

        // Log kanalı
        try {
            const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
            if (logKanalId) {
                const kanal = await interaction.client.channels.fetch(logKanalId).catch(() => null);
                if (kanal?.isTextBased?.()) {
                    await kanal.send({
                        embeds: [logEmbed('Mute Logu',
                            `**Susturulan:** ${hedef.user.tag} (\`${hedef.id}\`)\n` +
                            `**Yetkili:** ${interaction.user.tag} (\`${interaction.user.id}\`)\n` +
                            `**Süre:** ${sureYazdir(sureMs)} (bitiş <t:${bitis}:R>)\n` +
                            `**Sebep:** ${sebep}`)]
                    });
                }
            }
        } catch (error) {
            console.error('[MUTE] Log gönderilemedi:', error.message);
        }
    }
};
