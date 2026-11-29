/**
 * /koruma — Anti-Raid / Anti-Nuke (Guard) sistemi yönetimi.
 *
 * Bu komut, koruma altındaki events/korumasistemleri.js dosyasının kullandığı
 * ayar anahtarlarını yönetir:
 *   guardAktif     : guard açık mı
 *   guardYedekBloke: müdahale sonrası bloke edilmiş kurtarma yedeği var mı
 *   sunucuYedek    : services/sunucuYedek.js'in aldığı son yedek
 * Korumalı dosyaların içeriği bu komut tarafından asla değiştirilmez.
 */
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { ayarGetir, ayarKaydet } = require('../utils/db');
const { temelEmbed, hataEmbed, basariEmbed } = require('../utils/embeds');
const { MARVEX_COLOR, MARVEX_DANGER, MARVEX_SUCCESS, MARVEX_WARN } = require('../utils/embeds');

const GEREKLI_IZINLER = [
    ['Denetim kaydını görme', PermissionFlagsBits.ViewAuditLog],
    ['Rol yönetme', PermissionFlagsBits.ManageRoles],
    ['Kanal yönetme', PermissionFlagsBits.ManageChannels],
    ['Üye banlama', PermissionFlagsBits.BanMembers],
    ['Üye atma', PermissionFlagsBits.KickMembers]
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('koruma')
        .setDescription('MARVEX Anti-Raid / Anti-Nuke (Guard) sistemini yönetir.')
        .addSubcommand(sub => sub
            .setName('durum')
            .setDescription('Guard durumunu, eksik izinleri ve son yedeği gösterir.'))
        .addSubcommand(sub => sub
            .setName('ac')
            .setDescription('Guard sistemini açar (1 saniyede 5 korumalı işlem = müdahale).'))
        .addSubcommand(sub => sub
            .setName('kapat')
            .setDescription('Guard sistemini kapatır.'))
        .addSubcommand(sub => sub
            .setName('yedek-al')
            .setDescription('Şimdi manuel olarak sunucu yedeği alır.')),

    requiredPerms: [PermissionFlagsBits.Administrator],

    async execute(interaction) {
        await interaction.deferReply();
        const altKomut = interaction.options.getSubcommand();

        if (altKomut === 'ac') {
            ayarKaydet(interaction.guild.id, 'guardAktif', true);
            return interaction.editReply({
                embeds: [basariEmbed('Guard Açıldı',
                    'Anti-Raid / Anti-Nuke sistemi aktif.\n\n' +
                    '⚠️ **Önemli:** Bot rolünü, saldırıda kullanılabilecek yüksek yetkili rollerin **üzerine** taşı. ' +
                    'Aksi hâlde Discord hiyerarşi kuralı nedeniyle müdahale edilemez.')]
            });
        }

        if (altKomut === 'kapat') {
            ayarKaydet(interaction.guild.id, 'guardAktif', false);
            return interaction.editReply({
                embeds: [temelEmbed('🔒 Guard Kapatıldı')
                    .setDescription('Anti-Raid / Anti-Nuke sistemi devre dışı bırakıldı.')]
            });
        }

        if (altKomut === 'yedek-al') {
            const { yedekAl } = require('../services/sunucuYedek');
            const yedek = await yedekAl(interaction.guild);
            if (!yedek) {
                return interaction.editReply({
                    embeds: [hataEmbed('Yedek Alınamadı',
                        'Yedek alınamadı. Botun **Rolleri/Kanalları Yönet** yetkeleri olduğundan emin ol.')]
                });
            }
            return interaction.editReply({
                embeds: [basariEmbed('Yedek Alındı',
                    `${yedek.roller.length} rol ve ${yedek.kanallar.length} kanal yedeklendi.\n` +
                    `**Zaman:** ${yedek.alinmaZamani}`)]
            });
        }

        // --- durum ---
        const guild = interaction.guild;
        const botMember = guild.members.me;
        const guardAktif = ayarGetir(guild.id, 'guardAktif', false) === true;
        const yedekBloke = ayarGetir(guild.id, 'guardYedekBloke', false) === true;
        const yedek = ayarGetir(guild.id, 'sunucuYedek', null);

        const eksikIzinler = GEREKLI_IZINLER
            .filter(([, izin]) => !botMember.permissions.has(izin))
            .map(([ad]) => `• ${ad}`);

        // Bot rolü, yönetici (Administrator) izni olan rollere göre nerede?
        const adminRoller = guild.roles.cache.filter(role =>
            role.id !== guild.id && !role.managed &&
            role.permissions.has(PermissionFlagsBits.Administrator)
        );
        const botEnYuksekRol = botMember.roles.highest;
        const botUstundeYonetici = adminRoller.filter(role =>
            role.comparePositionTo(botEnYuksekRol) > 0
        );

        const yedekSatiri = yedek
            ? `**Zaman:** ${yedek.alinmaZamani}\n**Rol:** ${yedek.roller?.length ?? 0} • **Kanal:** ${yedek.kanallar?.length ?? 0}`
            : 'Henüz yedek alınmamış. `/koruma yedek-al` ile hemen alabilirsin.';

        const embed = new EmbedBuilder()
            .setTitle('🛡️ MARVEX | Guard Durumu')
            .setColor(guardAktif ? MARVEX_SUCCESS : MARVEX_WARN)
            .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
            .setTimestamp()
            .addFields(
                {
                    name: 'Sistem',
                    value: guardAktif
                        ? '🟢 **AKTİF** — 1 saniyede 5 korumalı işlemde otomatik müdahale (ban + yedekten geri yükleme).'
                        : '🔴 **KAPALI** — `/koruma ac` ile açabilirsin.'
                },
                { name: 'Son Güvenli Yedek', value: yedekSatiri },
                {
                    name: 'Eksik İzinler',
                    value: eksikIzinler.length
                        ? eksikIzinler.join('\n')
                        : '✅ Guard için gerekli tüm izinler mevcut.'
                },
                {
                    name: 'Rol Hiyerarşisi',
                    value: botUstundeYonetici.size > 0
                        ? `⚠️ Bot rolünün üzerinde **${botUstundeYonetici.size}** yönetici rolü var: ` +
                          botUstundeYonetici.map(role => role.name).slice(0, 5).join(', ') +
                          '. Bu rol sahiplerine karşı Discord hiyerarşisi nedeniyle müdahale edilemez.'
                        : '✅ Bot rolü tüm yönetici rollerinin üzerinde.'
                }
            );

        if (yedekBloke) {
            embed.addFields({
                name: '⚠️ Kurtarma Yedeği Bloke',
                value: 'Son müdahaleden kalan bloke durumu var; temiz yedek alınıncaya kadar otomatik yedek durduruldu. `/koruma yedek-al` ile yeni yedek al.'
            });
            embed.setColor(MARVEX_DANGER);
        }

        await interaction.editReply({ embeds: [embed] });
    }
};
