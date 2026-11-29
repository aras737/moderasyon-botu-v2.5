/**
 * /duyuru — profesyonel embed duyuru gönderir.
 */
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const { temelEmbed, hataEmbed } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('duyuru')
        .setDescription('Seçilen kanala embed duyuru gönderir.')
        .addChannelOption(option => option
            .setName('kanal')
            .setDescription('Duyurunun gönderileceği kanal')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true))
        .addStringOption(option => option
            .setName('baslik')
            .setDescription('Duyuru başlığı')
            .setRequired(true))
        .addStringOption(option => option
            .setName('icerik')
            .setDescription('Duyuru içeriği')
            .setRequired(true))
        .addStringOption(option => option
            .setName('renk')
            .setDescription('Duyuru rengi')
            .addChoices(
                { name: 'Mavi (varsayılan)', value: 'mavi' },
                { name: 'Yeşil', value: 'yesil' },
                { name: 'Kırmızı', value: 'kirmizi' },
                { name: 'Sarı', value: 'sari' },
                { name: 'Mor', value: 'mor' }
            ))
        .addBooleanOption(option => option
            .setName('etiketle')
            .setDescription('@everyone etiketi ekle')),

    requiredPerms: [PermissionFlagsBits.ManageGuild],

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const kanal = interaction.options.getChannel('kanal', true);
        const baslik = interaction.options.getString('baslik', true).slice(0, 250);
        const icerik = interaction.options.getString('icerik', true).slice(0, 4000);
        const renk = interaction.options.getString('renk') || 'mavi';
        const etiketle = interaction.options.getBoolean('etiketle') === true;

        const botMember = interaction.guild.members.me;
        if (!kanal.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)) {
            return interaction.editReply({ content: `❌ ${kanal} kanalında mesaj gönderme iznim yok.` });
        }
        if (etiketle && !kanal.permissionsFor(botMember)?.has(PermissionFlagsBits.MentionEveryone)) {
            return interaction.editReply({
                content: `❌ ${kanal} kanalında **Everyone'ı Etiketle** iznim yok.`
            });
        }

        const renkler = {
            mavi: 0x5865f2,
            yesil: 0x2ecc71,
            kirmizi: 0xda373c,
            sari: 0xf1c40f,
            mor: 0x9b59b6
        };

        const embed = temelEmbed(`📢 ${baslik}`)
            .setColor(renkler[renk] || renkler.mavi)
            .setDescription(icerik);

        try {
            await kanal.send({
                content: etiketle ? '@everyone' : undefined,
                embeds: [embed],
                allowedMentions: etiketle ? { parse: ['everyone'] } : { parse: [] }
            });
        } catch (error) {
            console.error('[DUYURU] Gönderilemedi:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Duyuru Gönderilemedi', `Discord API hatası: ${error.message}`)]
            });
        }

        await interaction.editReply({ content: `✅ Duyuru ${kanal} kanalına gönderildi.` });
    }
};
