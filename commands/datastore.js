/**
 * /datastore — MARVEX veri ayarlarını görüntüler/temizler (yönetici aracı).
 * Ayarlar ve sunucuya özel veriler (talep kayıtları, ses odaları) iki ayrı
 * listede gösterilir. Tam silme işlemi onay butonu ister.
 */
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { sunucuAyarlariniGetir, sunucuSil } = require('../utils/db');
const { temelEmbed, hataEmbed } = require('../utils/embeds');
const Storage = require('../services/storage');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('datastore')
        .setDescription('MARVEX veri ayarlarını görüntüler veya temizler.')
        .addSubcommand(sub => sub
            .setName('liste')
            .setDescription('Bu sunucu için kayıtlı tüm ayarları listeler.'))
        .addSubcommand(sub => sub
            .setName('sil')
            .setDescription('Bu sunucuya ait TÜM MARVEX verisini siler (onay ister).')),

    requiredPerms: [PermissionFlagsBits.Administrator],

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const altKomut = interaction.options.getSubcommand();

        if (altKomut === 'liste') {
            const ayarlar = sunucuAyarlariniGetir(interaction.guild.id);
            const anahtarlar = Object.keys(ayarlar);

            const gizliAnahtarlar = ['sunucuYedek'];
            const satirlar = anahtarlar.map(anahtar => {
                if (gizliAnahtarlar.includes(anahtar)) {
                    const yedek = ayarlar[anahtar];
                    return `• \`${anahtar}\`: ${yedek?.roller?.length ?? 0} rol, ${yedek?.kanallar?.length ?? 0} kanal (${yedek?.alinmaZamani || 'zaman yok'})`;
                }
                const deger = ayarlar[anahtar];
                const yazdir = Array.isArray(deger) ? `[${deger.length} öğe]` : String(deger);
                return `• \`${anahtar}\`: ${yazdir.slice(0, 80)}`;
            });

            const embed = temelEmbed('🗃️ MARVEX | Sunucu Verisi')
                .setDescription(
                    satirlar.length
                        ? satirlar.join('\n')
                        : 'Bu sunucu için kayıtlı ayar bulunmuyor.'
                );
            return interaction.editReply({ embeds: [embed] });
        }

        // --- sil (onay butonlu) ---
        const onayRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('datastore_onay')
                .setLabel('Evet, Tüm Veriyi Sil')
                .setStyle(ButtonStyle.Danger)
        );

        await interaction.editReply({
            content: '⚠️ Bu işlem bu sunucuya ait **tüm** MARVEX verisini kalıcı olarak siler: koruma ayarları, güvenli botlar, log kanalı, talep kayıtları, ses odası eşlemeleri ve **Anti-Raid kurtarma yedeği**.\n\nEmin misin?',
            components: [onayRow]
        });
    },

    /** Onay butonu işleyicisi (index.js yönlendiricisi 'datastore_' önekini buraya taşır) */
    async interactionHandler(interaction) {
        if (!interaction.isButton() || interaction.customId !== 'datastore_onay') return;

        try {
            await interaction.deferUpdate();

            // Yönetici izni hâlâ geçerli mi?
            if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) !== true) {
                await interaction.followUp({
                    content: '⛔ Bu işlemi yalnızca yöneticiler onaylayabilir.',
                    flags: MessageFlags.Ephemeral
                });
                return;
            }

            sunucuSil(interaction.guild.id);
            await interaction.editReply({
                content: '✅ Bu sunucuya ait tüm MARVEX verisi silindi.',
                components: []
            });
        } catch (error) {
            console.error('[DATASTORE] Silme hatası:', error);
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: '❌ Veri silinirken hata oluştu.', components: [] }).catch(() => {});
            }
        }
    }
};
