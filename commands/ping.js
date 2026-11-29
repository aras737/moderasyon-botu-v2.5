/**
 * /ping — MARVEX gecikme ve sistem durumu.
 */
const { SlashCommandBuilder } = require('discord.js');
const { temelEmbed } = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('MARVEX gecikme ve sistem durumunu gösterir.'),

    requiredPerms: [],

    async execute(interaction) {
        const gonderilen = Date.now();
        await interaction.reply({ content: '🏓 Ölçülüyor...' });
        const rondtrip = Date.now() - gonderilen;

        const uptimeSaniye = Math.floor(interaction.client.uptime / 1000);
        const gun = Math.floor(uptimeSaniye / 86400);
        const saat = Math.floor((uptimeSaniye % 86400) / 3600);
        const dakika = Math.floor((uptimeSaniye % 3600) / 60);

        const embed = temelEmbed('🏓 Pong!')
            .setDescription(
                `**WebSocket gecikmesi:** ${interaction.client.ws.ping} ms\n` +
                `**Mesaj gecikmesi:** ${rondtrip} ms\n` +
                `**Çalışma süresi:** ${gun} gün ${saat} saat ${dakika} dakika`
            );

        await interaction.editReply({ content: null, embeds: [embed] });
    }
};
