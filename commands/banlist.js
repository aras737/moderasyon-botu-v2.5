/**
 * /banlist — sunucudaki yasaklı kullanıcıları sayfalar hâlinde listeler.
 */
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { MARVEX_DANGER } = require('../utils/embeds');

const SAYFA_BOYUTU = 10;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('banlist')
        .setDescription('Sunucudaki yasaklı kullanıcıları listeler.')
        .addIntegerOption(option => option
            .setName('sayfa')
            .setDescription('Görüntülenecek sayfa numarası')
            .setMinValue(1)),

    requiredPerms: [PermissionFlagsBits.BanMembers],

    async execute(interaction) {
        await interaction.deferReply();

        let bans;
        try {
            bans = await interaction.guild.bans.fetch();
        } catch (error) {
            console.error('[BANLIST] Yasak listesi alınamadı:', error);
            return interaction.editReply({
                content: '❌ Yasak listesi alınamadı. Botun **Ban Members** yetkisi olduğundan emin ol.'
            });
        }

        if (bans.size === 0) {
            return interaction.editReply({ content: '✅ Bu sunucuda yasaklı kullanıcı bulunmuyor.' });
        }

        const liste = [...bans.values()];
        const toplamSayfa = Math.ceil(liste.length / SAYFA_BOYUTU);
        const sayfa = Math.min(interaction.options.getInteger('sayfa') || 1, toplamSayfa);
        const dilim = liste.slice((sayfa - 1) * SAYFA_BOYUTU, sayfa * SAYFA_BOYUTU);

        const embed = new EmbedBuilder()
            .setTitle(`🔨 MARVEX | Yasaklı Kullanıcılar (${liste.length})`)
            .setDescription(
                dilim.map((ban, index) => {
                    const sira = (sayfa - 1) * SAYFA_BOYUTU + index + 1;
                    const sebep = ban.reason ? ` — *${ban.reason.slice(0, 60)}*` : '';
                    return `\`${sira}.\` **${ban.user.tag}** (\`${ban.user.id}\`)${sebep}`;
                }).join('\n')
            )
            .setColor(MARVEX_DANGER)
            .setFooter({ text: `Sayfa ${sayfa}/${toplamSayfa} • MARVEX Güvenlik Sistemi` })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
    }
};
