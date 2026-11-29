/**
 * /destek — MARVEX ticket (destek talebi) sistemi.
 *
 * Akış:
 *   1. /destek kur          -> panel embed'i + "Talep Aç" butonu gönderilir
 *   2. Kullanıcı butona basır -> sadece kendisine açık talep kanalı açılır
 *   3. Kanal içindeki "Kapat" butonu -> talep kilitlenir; "Sil" ile kaldırılır
 *
 * Ayarlar (utils/db):
 *   destekKanal   : panel mesajının bulunduğu kanal ID
 *   destekPanelId : panel mesaj ID
 *   destekKategori: taleplerin açılacağı kategori ID
 *   destekSayac   : açılan talep sayacı
 * Talep kayıtları: Storage guild data -> destekKayitlari
 */
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    EmbedBuilder
} = require('discord.js');
const { ayarGetir, ayarKaydet } = require('../utils/db');
const { temelEmbed, basariEmbed, hataEmbed, logEmbed, MARVEX_COLOR, MARVEX_DANGER, MARVEX_SUCCESS } = require('../utils/embeds');
const Storage = require('../services/storage');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('destek')
        .setDescription('MARVEX destek talebi (ticket) sistemini yönetir.')
        .addSubcommand(sub => sub
            .setName('kur')
            .setDescription('Talep panelini bu kanala kurar.')
            .addChannelOption(option => option
                .setName('kategori')
                .setDescription('Taleplerin açılacağı kategori (boşsa otomatik)')
                .addChannelTypes(ChannelType.GuildCategory)))
        .addSubcommand(sub => sub
            .setName('ekle')
            .setDescription('Aktif talebe bir üye ekler (talep kanalında kullan).')
            .addUserOption(option => option
                .setName('kullanici')
                .setDescription('Talebe eklenecek üye')
                .setRequired(true))),

    requiredPerms: [PermissionFlagsBits.Administrator],

    /** Talep kanalı adı doğrulaması */
    talepKanaliMi(channel) {
        return Boolean(
            channel &&
            channel.isTextBased?.() &&
            channel.name.startsWith('destek-') &&
            channel.topic?.startsWith('MARVEX-TALEP:')
        );
    },

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const altKomut = interaction.options.getSubcommand();

        if (altKomut === 'ekle') {
            if (!this.talepKanaliMi(interaction.channel)) {
                return interaction.editReply({
                    embeds: [hataEmbed('Yanlış Kanal', 'Bu komut yalnızca bir destek talebi kanalında kullanılabilir.')]
                });
            }

            const uye = interaction.options.getUser('kullanici', true);
            try {
                await interaction.channel.permissionOverwrites.edit(uye, {
                    [PermissionFlagsBits.ViewChannel]: true,
                    [PermissionFlagsBits.SendMessages]: true
                });
            } catch (error) {
                console.error('[DESTEK] Üye eklenemedi:', error);
                return interaction.editReply({
                    embeds: [hataEmbed('Eklenemedi', `Discord API hatası: ${error.message}`)]
                });
            }

            return interaction.editReply({
                embeds: [basariEmbed('Üye Eklendi', `${uye} talebe eklendi.`)]
            });
        }

        // --- kur ---
        const kategori = interaction.options.getChannel('kategori');
        const botMember = interaction.guild.members.me;

        if (!interaction.channel.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)) {
            return interaction.editReply({ content: '❌ Bu kanalda mesaj gönderme iznim yok.' });
        }

        const panelEmbed = new EmbedBuilder()
            .setTitle('🎫 MARVEX | Destek Talebi')
            .setDescription(
                'Yardım mı lazım? Aşağıdaki **Talep Aç** butonuna basarak yalnızca sana ve yetkililere açık bir özel kanal oluştur.\n\n' +
                '• Talepler tek tek incelenir.\n' +
                '• Butona her basış yeni bir talep açar; mevcut talebini kullanmayı tercih et.'
            )
            .setColor(MARVEX_COLOR)
            .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('destek_ac')
                .setLabel('Talep Aç')
                .setEmoji('🎫')
                .setStyle(ButtonStyle.Primary)
        );

        let panelMesaji;
        try {
            panelMesaji = await interaction.channel.send({ embeds: [panelEmbed], components: [row] });
        } catch (error) {
            console.error('[DESTEK] Panel gönderilemedi:', error);
            return interaction.editReply({
                embeds: [hataEmbed('Panel Kurulamadı', `Discord API hatası: ${error.message}`)]
            });
        }

        ayarKaydet(interaction.guild.id, 'destekKanal', interaction.channel.id);
        ayarKaydet(interaction.guild.id, 'destekPanelId', panelMesaji.id);
        if (kategori) ayarKaydet(interaction.guild.id, 'destekKategori', kategori.id);

        return interaction.editReply({
            embeds: [basariEmbed('Talep Paneli Kuruldu', 'Panel mesajı gönderildi. Kullanıcılar artık talep açabilir.')]
        });
    },

    /** Buton etkileşimleri (index.js yönlendiricisi 'destek_' önekini buraya taşır) */
    async interactionHandler(interaction) {
        if (!interaction.isButton() || !interaction.customId.startsWith('destek_')) return;
        const eylem = interaction.customId.slice('destek_'.length);

        try {
            if (eylem === 'ac') {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                // Açık talebi var mı?
                const kayitlar = Storage.getGuildData(interaction.guild.id, 'destekKayitlari', {});
                const acikTalep = Object.values(kayitlar).find(k =>
                    k?.acik === true && k?.kullaniciId === interaction.user.id
                );
                if (acikTalep) {
                    return interaction.editReply({
                        content: `⚠️ Zaten açık talebin var: <#${acikTalep.kanalId}>`
                    });
                }

                const guild = interaction.guild;
                const sayaclar = ayarGetir(guild.id, 'destekSayac', 0);
                const talepNo = Number(sayaclar) + 1;
                ayarKaydet(guild.id, 'destekSayac', talepNo);

                const kategoriId = ayarGetir(guild.id, 'destekKategori', null);
                const kanalAdi = `destek-${talepNo}-${interaction.user.username}`
                    .toLowerCase()
                    .replace(/[^a-z0-9-ğüşöçı]/gi, '')
                    .slice(0, 90);

                const botMember = guild.members.me;
                const izinler = [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.ViewChannel]
                    },
                    {
                        id: interaction.user.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory,
                            PermissionFlagsBits.AttachFiles
                        ]
                    }
                ];
                if (botMember) {
                    izinler.push({
                        id: botMember.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory,
                            PermissionFlagsBits.ManageChannels,
                            PermissionFlagsBits.ManageMessages
                        ]
                    });
                }

                const kanal = await guild.channels.create({
                    name: kanalAdi || `destek-${talepNo}`,
                    type: ChannelType.GuildText,
                    parent: kategoriId || undefined,
                    topic: `MARVEX-TALEP: ${talepNo} | Kullanıcı: ${interaction.user.tag} (${interaction.user.id})`,
                    permissionOverwrites: izinler,
                    reason: `MARVEX destek talebi #${talepNo} — ${interaction.user.tag}`
                }).catch(error => {
                    console.error('[DESTEK] Talep kanalı açılamadı:', error);
                    return null;
                });

                if (!kanal) {
                    return interaction.editReply({
                        content: '❌ Talep kanalı açılamadı. Botun **Kanalları Yönet** yetkisi olduğundan emin ol.'
                    });
                }

                kayitlar[kanal.id] = {
                    talepNo,
                    kanalId: kanal.id,
                    kullaniciId: interaction.user.id,
                    kullaniciTag: interaction.user.tag,
                    acilis: new Date().toISOString(),
                    acik: true
                };
                Storage.setGuildData(guild.id, 'destekKayitlari', kayitlar);

                const talepEmbed = new EmbedBuilder()
                    .setTitle(`🎫 Talep #${talepNo}`)
                    .setDescription(
                        `${interaction.user} destek talebi açtı.\n\n` +
                        'Sorununu tek mesajda net anlat, yetkililer en kısa sürede dönecek.\n' +
                        'İşin bitince aşağıdaki **Kapat** butonunu kullan.'
                    )
                    .setColor(MARVEX_COLOR)
                    .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
                    .setTimestamp();

                const kapatRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('destek_kapat')
                        .setLabel('Talebi Kapat')
                        .setEmoji('🔒')
                        .setStyle(ButtonStyle.Danger)
                );

                await kanal.send({
                    content: `${interaction.user}`,
                    embeds: [talepEmbed],
                    components: [kapatRow]
                });

                return interaction.editReply({
                    content: `✅ Talebin açıldı: ${kanal}`
                });
            }

            if (eylem === 'kapat') {
                if (!interaction.customId.startsWith('destek_kapat')) return;
                await interaction.deferUpdate();

                const kanal = interaction.channel;
                const kayitlar = Storage.getGuildData(interaction.guild.id, 'destekKayitlari', {});
                const kayit = kayitlar[kanal.id];
                const talepSahibi = kayit?.kullaniciId || (kanal.topic?.match(/\((\d{17,20})\)/)?.[1]);

                // Talebi yalnızca sahibi veya yetkililer kapatabilir.
                const yetkili = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) === true ||
                    interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) === true;
                if (interaction.user.id !== talepSahibi && !yetkili) {
                    return interaction.followUp({
                        content: '⛔ Bu talebi yalnızca talep sahibi veya yetkililer kapatabilir.',
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Kilitle: herkese yazmayı kapat.
                await kanal.permissionOverwrites.edit(kanal.guild.id, {
                    [PermissionFlagsBits.SendMessages]: false
                }).catch(() => {});

                if (talepSahibi) {
                    await kanal.permissionOverwrites.edit(talepSahibi, {
                        [PermissionFlagsBits.SendMessages]: false
                    }).catch(() => {});
                }

                if (kayit) {
                    kayit.acik = false;
                    kayit.kapanis = new Date().toISOString();
                    kayit.kapatan = interaction.user.tag;
                    kayitlar[kanal.id] = kayit;
                    Storage.setGuildData(interaction.guild.id, 'destekKayitlari', kayitlar);
                }

                const kapatildiEmbed = new EmbedBuilder()
                    .setTitle('🔒 Talep Kapatıldı')
                    .setDescription(
                        `${interaction.user} talebi kapattı.\n` +
                        'Kayıt tutuldu. Kanalı tamamen kaldırmak için aşağıdaki butonu kullan.'
                    )
                    .setColor(MARVEX_DANGER)
                    .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
                    .setTimestamp();

                const silRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('destek_sil')
                        .setLabel('Talebi Sil')
                        .setEmoji('🗑️')
                        .setStyle(ButtonStyle.Danger)
                );

                await interaction.editReply({ embeds: [kapatildiEmbed], components: [silRow] });
                return;
            }

            if (eylem === 'sil') {
                if (!interaction.customId.startsWith('destek_sil')) return;
                await interaction.deferUpdate();

                const kanal = interaction.channel;
                const kayitlar = Storage.getGuildData(interaction.guild.id, 'destekKayitlari', {});
                const kayit = kayitlar[kanal.id];

                // Silme yetkisi: yalnızca yetkililer.
                const yetkili = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) === true ||
                    interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) === true;
                if (!yetkili) {
                    return interaction.followUp({
                        content: '⛔ Talebi yalnızca yetkililer silebilir.',
                        flags: MessageFlags.Ephemeral
                    });
                }

                // Önce log kanalına kaydı düş, sonra kanalı sil.
                const logKanalId = ayarGetir(interaction.guild.id, 'logKanal', null);
                if (logKanalId) {
                    const logKanal = await interaction.client.channels.fetch(logKanalId).catch(() => null);
                    if (logKanal?.isTextBased?.()) {
                        await logKanal.send({
                            embeds: [logEmbed('Talep Silindi',
                                `**Talep:** #${kayit?.talepNo ?? '?'} (${kanal.name})\n` +
                                `**Açan:** ${kayit?.kullaniciTag ?? 'Bilinmiyor'}\n` +
                                `**Silen:** ${interaction.user.tag}`)]
                        }).catch(() => {});
                    }
                }

                if (kayit) {
                    kayit.silindi = true;
                    kayitlar[kanal.id] = kayit;
                    Storage.setGuildData(interaction.guild.id, 'destekKayitlari', kayitlar);
                }

                await kanal.delete(`MARVEX talep silindi — ${interaction.user.tag}`).catch(() => {});
                return;
            }
        } catch (error) {
            console.error('[DESTEK] Etkileşim hatası:', error);
            const response = { content: '❌ Talep işlemi sırasında hata oluştu.', components: [] };
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply(response).catch(() => {});
            } else if (interaction.isRepliable()) {
                await interaction.reply({ ...response, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
};
