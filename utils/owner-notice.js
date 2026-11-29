/**
 * MARVEX — bot sahibine açılış bildirimi gönderir.
 * BOT_OWNER_ID ayarlı değilse sessizce atlanır.
 */
const { temelEmbed } = require('./embeds');

/**
 * @param {import('discord.js').Client} client
 * @param {import('./../services/storage')} Storage
 * @param {number} komutSayisi
 */
async function sendOwnerStartupNotice(client, Storage, komutSayisi) {
    const botOwnerId = (process.env.BOT_OWNER_ID || '').trim();
    if (!/^\d{17,20}$/.test(botOwnerId)) {
        console.warn('[OWNER-DM] BOT_OWNER_ID ayarlı değil; açılış bildirimi gönderilmedi.');
        return;
    }

    const owner = await client.users.fetch(botOwnerId).catch(() => null);
    if (!owner) {
        console.warn('[OWNER-DM] BOT_OWNER_ID kullanıcısı bulunamadı.');
        return;
    }

    const sunucuSayisi = client.guilds.cache.size;
    const embed = temelEmbed('🚀 MARVEX Başlatıldı')
        .setDescription(
            `MARVEX başarıyla çalıştırıldı.\n\n` +
            `**Bot:** ${client.user.tag} (\`${client.user.id}\`)\n` +
            `**Sunucu sayısı:** ${sunucuSayisi}\n` +
            `**Yüklü komut:** ${komutSayisi}`
        );

    await owner.send({ embeds: [embed] });
}

module.exports = { sendOwnerStartupNotice };
