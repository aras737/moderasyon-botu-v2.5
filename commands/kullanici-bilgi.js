/**
 * /kullanici-bilgi — üye bilgilerini ve rol/hiyerarşi özetini gösterir.
 */
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { MARVEX_COLOR } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kullanici-bilgi')
        .setDescription('Bir üyenin bilgilerini gösterir.')
        .addUserOption(option => option
            .setName('kullanici')
            .setDescription('Bilgileri görüntülenecek üye (boşsa sen)')),

    requiredPerms: [],

    async execute(interaction) {
        await interaction.deferReply();

        const user = interaction.options.getUser('kullanici') || interaction.user;
        const member = interaction.options.getMember('kullanici') ||
            interaction.member ||
            await interaction.guild.members.fetch(user.id).catch(() => null);

        const embed = new EmbedBuilder()
            .setTitle(`👤 ${user.tag}`)
            .setThumbnail(user.displayAvatarURL({ size: 256 }))
            .setColor(MARVEX_COLOR)
            .setFooter({ text: `MARVEX • ${user.id}` })
            .setTimestamp();

        if (!member) {
            embed.setDescription('Bu kullanıcı sunucuda bulunmuyor; Discord hesabı hakkında temel bilgiler:');
            embed.addFields(
                { name: '📅 Hesap Oluşturma', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
                { name: '🤖 Bot mu?', value: user.bot ? 'Evet' : 'Hayır', inline: true }
            );
        } else {
            const roller = member.roles.cache
                .filter(role => role.id !== interaction.guild.id)
                .sort((a, b) => b.position - a.position)
                .map(role => role.toString());

            embed.addFields(
                { name: '🆔 Kullanıcı ID', value: `\`${user.id}\``, inline: true },
                { name: '📅 Hesap Oluşturma', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
                { name: '📥 Sunucuya Katılım', value: member.joinedTimestamp
                    ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>`
                    : 'Bilinmiyor', inline: true },
                { name: '🤖 Bot mu?', value: user.bot ? 'Evet' : 'Hayır', inline: true },
                { name: '🔨 Zaman Aşımı', value: member.isCommunicationDisabled()
                    ? `<t:${Math.floor(member.communicationDisabledUntilTimestamp / 1000)}:R>`
                    : 'Yok', inline: true },
                { name: `🏷️ Roller (${roller.length})`, value: roller.length
                    ? roller.slice(0, 30).join(' ') + (roller.length > 30 ? ` … +${roller.length - 30}` : '')
                    : 'Rol yok' }
            );
        }

        await interaction.editReply({ embeds: [embed] });
    }
};
