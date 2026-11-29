/**
 * /ses-paneli — MARVEX geçici ses odası sistemi.
 *
 * Akış:
 *   1. /ses-paneli kur -> "Oda Oluştur" amaçlı bir ses kanalı işaretlenir
 *      (verilmezse otomatik oluşturulur; kategori de verilebilir)
 *   2. Kullanıcı bu kanala katılınca ona özel bir ses odası açılır ve taşınır
 *   3. Oda boşalınca (sahip dahil herkes çıkınca) otomatik silinir
 *
 * Ayarlar (utils/db):
 *   sesPanelKanal   : "Oda Oluştur" kanalı ID
 *   sesPanelKategori: özel odaların açılacağı kategori ID
 *   sesPanelKapali  : true ise sistem kapalı
 * Oda kayıtları: Storage guild data -> sesOdalari (kullaniciId -> kanalId)
 */
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    MessageFlags,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { ayarGetir, ayarKaydet } = require('../utils/db');
const { basariEmbed, hataEmbed, temelEmbed, MARVEX_COLOR } = require('../utils/embeds');
const Storage = require('../services/storage');

const ODA_SILME_GECIKME_MS = 30_000;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ses-paneli')
        .setDescription('MARVEX geçici ses odası sistemini yönetir.')
        .addSubcommand(sub => sub
            .setName('kur')
            .setDescription('Sistem kurar; "Oda Oluştur" kanalı yoksa oluşturur.')
            .addChannelOption(option => option
                .setName('kanal')
                .setDescription('Mevcut bir ses kanalını "Oda Oluştur" kanalı yap')
                .addChannelTypes(ChannelType.GuildVoice))
            .addChannelOption(option => option
                .setName('kategori')
                .setDescription('Özel odaların açılacağı kategori')
                .addChannelTypes(ChannelType.GuildCategory)))
        .addSubcommand(sub => sub
            .setName('kapat')
            .setDescription('Geçici ses odası sistemini kapatır (odalar kalır, yenisi açılmaz).'))
        .addSubcommand(sub => sub
            .setName('durum')
            .setDescription('Sistem durumunu gösterir.')),

    requiredPerms: [PermissionFlagsBits.Administrator],

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const altKomut = interaction.options.getSubcommand();

        if (altKomut === 'kapat') {
            ayarKaydet(interaction.guild.id, 'sesPanelKapali', true);
            return interaction.editReply({
                embeds: [basariEmbed('Ses Odası Sistemi Kapatıldı',
                    'Yeni özel oda açılmayacak. Mevcut odalar boşalınca silinmeye devam eder.')]
            });
        }

        if (altKomut === 'durum') {
            const kapali = ayarGetir(interaction.guild.id, 'sesPanelKapali', false) === true;
            const kanalId = ayarGetir(interaction.guild.id, 'sesPanelKanal', null);
            const odalar = Storage.getGuildData(interaction.guild.id, 'sesOdalari', {});

            const embed = temelEmbed('🔊 MARVEX | Geçici Ses Odaları')
                .setDescription(
                    `**Durum:** ${kapali ? '🔴 Kapalı' : kanalId ? '🟢 Açık' : '⚪ Kurulmamış'}\n` +
                    `**"Oda Oluştur" kanalı:** ${kanalId ? `<#${kanalId}>` : 'Ayarlanmamış (`/ses-paneli kur`)' }\n` +
                    `**Aktif özel oda sayısı:** ${Object.keys(odalar).length}`
                );
            return interaction.editReply({ embeds: [embed] });
        }

        // --- kur ---
        const guild = interaction.guild;
        const botMember = guild.members.me;

        if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels) ||
            !botMember.permissions.has(PermissionFlagsBits.MoveMembers)) {
            return interaction.editReply({
                embeds: [hataEmbed('Yetki Eksik', 'Botun **Kanalları Yönet** ve **Üyeleri Taşı** izinleri olmalı.')]
            });
        }

        let kanal = interaction.options.getChannel('kanal');
        let kategori = interaction.options.getChannel('kategori');

        try {
            if (!kategori) {
                kategori = await guild.channels.create({
                    name: '🔊 Geçici Ses Odaları',
                    type: ChannelType.GuildCategory,
                    reason: 'MARVEX geçici ses odası kategorisi'
                });
            }

            if (!kanal) {
                kanal = await guild.channels.create({
                    name: '➕ Oda Oluştur',
                    type: ChannelType.GuildVoice,
                    parent: kategori.id,
                    reason: 'MARVEX "Oda Oluştur" kanalı'
                });
            } else if (!kanal.parentId) {
                await kanal.setParent(kategori.id, { reason: 'MARVEX ses paneli kurulumu' }).catch(() => {});
            }
        } catch (error) {
            console.error('[SES-PANELI] Kurulum başarısız:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Kurulum Başarısız', `Discord API hatası: ${error.message}`)]
            });
        }

        ayarKaydet(guild.id, 'sesPanelKanal', kanal.id);
        ayarKaydet(guild.id, 'sesPanelKategori', kategori.id);
        ayarKaydet(guild.id, 'sesPanelKapali', false);

        return interaction.editReply({
            embeds: [basariEmbed('Ses Odası Sistemi Kuruldu',
                `**"Oda Oluştur" kanalı:** ${kanal}\n**Kategori:** ${kategori}\n\n` +
                'Kullanıcılar bu kanala katıldığında kendilerine özel bir ses odası açılır; oda boşalınca otomatik silinir.')]
        });
    },

    /** voiceStateUpdate dinleyicisi — index.js kurulum sırasında çağırır. */
    register(client) {
        client.on('voiceStateUpdate', async (eski, yeni) => {
            try {
                const guild = yeni.guild;
                if (ayarGetir(guild.id, 'sesPanelKapali', false) === true) return;

                const panelKanalId = ayarGetir(guild.id, 'sesPanelKanal', null);
                if (!panelKanalId) return;

                // --- Oda oluşturma: kullanıcı panele katıldı ---
                if (yeni.channelId === panelKanalId && yeni.member && !yeni.member.user.bot) {
                    const odalar = Storage.getGuildData(guild.id, 'sesOdalari', {});

                    // Kullanıcının zaten açık bir odası var mı?
                    const mevcutKanalId = odalar[yeni.member.id];
                    if (mevcutKanalId) {
                        const mevcut = guild.channels.cache.get(mevcutKanalId) ||
                            await guild.channels.fetch(mevcutKanalId).catch(() => null);
                        if (mevcut) {
                            await yeni.setChannel(mevcut).catch(() => {});
                            return;
                        }
                    }

                    const kategoriId = ayarGetir(guild.id, 'sesPanelKategori', null);
                    const odaAdi = `${yeni.member.displayName}'in Odası`.slice(0, 100);

                    const oda = await guild.channels.create({
                        name: odaAdi,
                        type: ChannelType.GuildVoice,
                        parent: kategoriId || undefined,
                        reason: `MARVEX geçici ses odası — ${yeni.member.user.tag}`
                    }).catch(error => {
                        console.error('[SES-PANELI] Oda açılamadı:', error.message);
                        return null;
                    });
                    if (!oda) return;

                    odalar[yeni.member.id] = oda.id;
                    Storage.setGuildData(guild.id, 'sesOdalari', odalar);

                    await yeni.setChannel(oda).catch(() => {});
                    return;
                }

                // --- Oda temizleme: kullanıcı bir kanaldan ayrıldı ---
                if (eski.channelId && eski.channelId !== panelKanalId) {
                    const odalar = Storage.getGuildData(guild.id, 'sesOdalari', {});
                    const sahipId = Object.entries(odalar)
                        .find(([, kanalId]) => kanalId === eski.channelId)?.[0];

                    if (!sahipId) return;

                    // Kısa bekleme: kullanıcı geri dönebilir / oda hâlâ dolu olabilir.
                    setTimeout(async () => {
                        try {
                            const guncelOda = guild.channels.cache.get(eski.channelId) ||
                                await guild.channels.fetch(eski.channelId).catch(() => null);
                            if (!guncelOda) return; // zaten silinmiş

                            if (guncelOda.members.size === 0) {
                                await guncelOda.delete('MARVEX: geçici oda boşaldı').catch(() => {});
                                const guncelOdalar = Storage.getGuildData(guild.id, 'sesOdalari', {});
                                if (guncelOdalar[sahipId] === eski.channelId) {
                                    delete guncelOdalar[sahipId];
                                    Storage.setGuildData(guild.id, 'sesOdalari', guncelOdalar);
                                }
                            }
                        } catch (error) {
                            console.error('[SES-PANELI] Oda temizlenemedi:', error.message);
                        }
                    }, ODA_SILME_GECIKME_MS).unref?.();
                }
            } catch (error) {
                console.error('[SES-PANELI] voiceStateUpdate hatası:', error);
            }
        });

        console.log('[SES-PANELI] voiceStateUpdate dinleyicisi kaydedildi.');
    }
};
