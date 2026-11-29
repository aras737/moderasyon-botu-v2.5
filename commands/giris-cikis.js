/**
 * /giris-cikis — hoş geldin / ayrılış mesajı kanalını yönetir.
 */
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const { ayarGetir, ayarKaydet } = require('../utils/db');
const { basariEmbed, temelEmbed } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('giris-cikis')
        .setDescription('Giriş/çıkış mesajı sistemini yönetir.')
        .addSubcommand(sub => sub
            .setName('kanal')
            .setDescription('Giriş/çıkış mesajlarının gönderileceği kanalı ayarlar.')
            .addChannelOption(option => option
                .setName('kanal')
                .setDescription('Giriş/çıkış kanalı')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)))
        .addSubcommand(sub => sub
            .setName('kapat')
            .setDescription('Giriş/çıkış mesajlarını kapatır.'))
        .addSubcommand(sub => sub
            .setName('durum')
            .setDescription('Mevcut giriş/çıkış ayarlarını gösterir.')),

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

            ayarKaydet(interaction.guild.id, 'girisCikisKanal', kanal.id);
            ayarKaydet(interaction.guild.id, 'girisCikisKapali', false);
            return interaction.editReply({
                embeds: [basariEmbed('Giriş/Çıkış Kanalı Ayarlandı',
                    `Hoş geldin ve ayrılış mesajları artık ${kanal} kanalına gönderilecek.`)]
            });
        }

        if (altKomut === 'kapat') {
            ayarKaydet(interaction.guild.id, 'girisCikisKapali', true);
            return interaction.editReply({
                embeds: [basariEmbed('Giriş/Çıkış Kapatıldı', 'Giriş/çıkış mesajları artık gönderilmeyecek.')]
            });
        }

        // --- durum ---
        const kanalId = ayarGetir(interaction.guild.id, 'girisCikisKanal', null);
        const kapali = ayarGetir(interaction.guild.id, 'girisCikisKapali', false) === true;

        const embed = temelEmbed('👋 MARVEX | Giriş/Çıkış Ayarları')
            .setDescription(
                `**Durum:** ${kapali ? '🔴 Kapalı' : kanalId ? '🟢 Açık' : '⚪ Kanal ayarlanmamış'}\n` +
                `**Kanal:** ${kanalId ? `<#${kanalId}>` : 'Ayarlanmamış (`/giris-cikis kanal`)'}`
            );

        await interaction.editReply({ embeds: [embed] });
    }
};
