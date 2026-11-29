/**
 * MARVEX — giriş/çıkış (hoş geldin / ayrılış) sistemi.
 * Ayarlar:
 *   girisCikisKanal : embed mesajlarının gönderileceği metin kanalı ID'si
 *   girisCikisKapali: true ise sistem devre dışı
 * /giris-cikis komutuyla yönetilir.
 */
const { ayarGetir } = require('../utils/db');
const { MARVEX_SUCCESS, MARVEX_DANGER } = require('../utils/embeds');
const { EmbedBuilder } = require('discord.js');

module.exports = client => {
    async function getKanal(guild) {
        if (ayarGetir(guild.id, 'girisCikisKapali', false) === true) return null;
        const kanalId = ayarGetir(guild.id, 'girisCikisKanal', null);
        if (!kanalId) return null;
        const kanal = await client.channels.fetch(kanalId).catch(() => null);
        return kanal?.isTextBased?.() ? kanal : null;
    }

    client.on('guildMemberAdd', async member => {
        try {
            const kanal = await getKanal(member.guild);
            if (!kanal) return;

            const embed = new EmbedBuilder()
                .setTitle('👋 Sunucuya Katıldı')
                .setDescription(
                    `**${member}** aramıza katıldı, hoş geldin!\n\n` +
                    `**Kullanıcı adı:** ${member.user.tag}\n` +
                    `**Hesap oluşturma:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:R>\n` +
                    `**Üye sayısı:** ${member.guild.memberCount}`
                )
                .setColor(MARVEX_SUCCESS)
                .setThumbnail(member.displayAvatarURL({ size: 256 }))
                .setFooter({ text: `MARVEX • ${member.user.id}` })
                .setTimestamp();

            await kanal.send({ embeds: [embed] });
        } catch (error) {
            console.error('[GIRIS-CIKIS] Giriş mesajı gönderilemedi:', error.message);
        }
    });

    client.on('guildMemberRemove', async member => {
        try {
            const kanal = await getKanal(member.guild);
            if (!kanal) return;

            const embed = new EmbedBuilder()
                .setTitle('🚪 Sunucudan Ayrıldı')
                .setDescription(
                    `**${member.user.tag}** sunucudan ayrıldı.\n\n` +
                    `**Katılma tarihi:** ${member.joinedTimestamp
                        ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
                        : 'Bilinmiyor'}\n` +
                    `**Üye sayısı:** ${member.guild.memberCount}`
                )
                .setColor(MARVEX_DANGER)
                .setThumbnail(member.displayAvatarURL({ size: 256 }))
                .setFooter({ text: `MARVEX • ${member.user.id}` })
                .setTimestamp();

            await kanal.send({ embeds: [embed] });
        } catch (error) {
            console.error('[GIRIS-CIKIS] Çıkış mesajı gönderilemedi:', error.message);
        }
    });
};
