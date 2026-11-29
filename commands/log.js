/**
 * /log — gelişmiş log kanalını ayarlar / gösterir / kapatır.
 */
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const { ayarGetir, ayarKaydet } = require('../utils/db');
const { basariEmbed, temelEmbed } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('log')
        .setDescription('MARVEX log sistemini yönetir.')
        .addSubcommand(sub => sub
            .setName('kanal')
            .setDescription('Logların gönderileceği kanalı ayarlar.')
            .addChannelOption(option => option
                .setName('kanal')
                .setDescription('Log kanalı')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)))
        .addSubcommand(sub => sub
            .setName('durum')
            .setDescription('Mevcut log ayarlarını gösterir.'))
        .addSubcommand(sub => sub
            .setName('kapat')
            .setDescription('Log sistemini kapatır.'))
        .addSubcommand(sub => sub
            .setName('ses')
            .setDescription('Ses kanalı hareketlerini açar/kapatır.')
            .addBooleanOption(option => option
                .setName('acik')
                .setDescription('Ses logu açık mı?')
                .setRequired(true))),

    requiredPerms: [PermissionFlagsBits.Administrator],

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const altKomut = interaction.options.getSubcommand();

        if (altKomut === 'kanal') {
            const kanal = interaction.options.getChannel('kanal', true);

            const botMember = interaction.guild.members.me;
            if (!kanal.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)) {
                return interaction.editReply({
                    content: `❌ ${kanal} kanalında mesaj gönderme iznim yok. Önce izin ver.`
                });
            }

            ayarKaydet(interaction.guild.id, 'logKanal', kanal.id);
            return interaction.editReply({
                embeds: [basariEmbed('Log Kanalı Ayarlandı',
                    `Tüm MARVEX logları ve Guard müdahale bildirimleri artık ${kanal} kanalına gönderilecek.`)]
            });
        }

        if (altKomut === 'kapat') {
            ayarKaydet(interaction.guild.id, 'logKanal', null);
            return interaction.editReply({
                embeds: [basariEmbed('Log Sistemi Kapatıldı', 'Log mesajları artık gönderilmeyecek.')]
            });
        }

        if (altKomut === 'ses') {
            const acik = interaction.options.getBoolean('acik', true);
            ayarKaydet(interaction.guild.id, 'sesLog', acik);
            return interaction.editReply({
                embeds: [basariEmbed(acik ? 'Ses Logu Açıldı' : 'Ses Logu Kapatıldı',
                    acik
                        ? 'Ses kanalı giriş/çıkış/taşınma hareketleri log kanalına yazılacak.'
                        : 'Ses hareketleri artık loglanmayacak.')]
            });
        }

        // --- durum ---
        const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
        const sesLog = ayarGetir(interaction.guild.id, 'sesLog', false) === true;
        const guardAktif = ayarGetir(interaction.guild.id, 'guardAktif', false) === true;
        const girisCikisKanalId = ayarGetir(interaction.guild.id, 'girisCikisKanal', null);

        const embed = temelEmbed('📋 MARVEX | Log Ayarları')
            .setDescription(
                `**Log kanalı:** ${logKanalId ? `<#${logKanalId}>` : 'Ayarlanmamış (/log kanal)'}\n` +
                `**Ses logu:** ${sesLog ? 'Açık' : 'Kapalı'} (/log ses)\n` +
                `**Guard:** ${guardAktif ? 'Aktif' : 'Kapalı'} (/koruma)\n` +
                `**Giriş/çıkış kanalı:** ${girisCikisKanalId ? `<#${girisCikisKanalId}>` : 'Ayarlanmamış (/giris-cikis)'}`
            );

        await interaction.editReply({ embeds: [embed] });
    }
};
