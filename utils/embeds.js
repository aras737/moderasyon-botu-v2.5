/**
 * MARVEX — ortak embed tasarım katmanı.
 * Tüm komutlar bu yardımcıları kullanarak tutarlı, profesyonel görünüm sağlar.
 */
const { EmbedBuilder } = require('discord.js');

const MARVEX_COLOR = 0x5865f2;   // Ana marka rengi (blurple)
const MARVEX_DANGER = 0xda373c;  // Kritik/uyarı
const MARVEX_SUCCESS = 0x2ecc71; // Başarılı işlem
const MARVEX_WARN = 0xf1c40f;    // Uyarı/karar bekleme
const MARVEX_LOG = 0x2b73d0;     // Log embed'leri

/**
 * Marka ayaklı, zaman damgalı temel embed üretir.
 * @param {string} [title]
 */
function temelEmbed(title = null) {
    const embed = new EmbedBuilder()
        .setColor(MARVEX_COLOR)
        .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
        .setTimestamp();
    if (title) embed.setTitle(title);
    return embed;
}

/** Başarılı işlem embed'i */
function basariEmbed(baslik, aciklama) {
    return temelEmbed(`✅ ${baslik}`)
        .setColor(MARVEX_SUCCESS)
        .setDescription(aciklama);
}

/** Hata embed'i */
function hataEmbed(baslik, aciklama) {
    return temelEmbed(`❌ ${baslik}`)
        .setColor(MARVEX_DANGER)
        .setDescription(aciklama);
}

/** Uyarı embed'i */
function uyarıEmbed(baslik, aciklama) {
    return temelEmbed(`⚠️ ${baslik}`)
        .setColor(MARVEX_WARN)
        .setDescription(aciklama);
}

/** Log embed'i (log kanalına gider) */
function logEmbed(baslik, aciklama) {
    return temelEmbed(`MARVEX | ${baslik}`)
        .setColor(MARVEX_LOG)
        .setDescription(aciklama);
}

module.exports = {
    MARVEX_COLOR,
    MARVEX_DANGER,
    MARVEX_SUCCESS,
    MARVEX_WARN,
    MARVEX_LOG,
    temelEmbed,
    basariEmbed,
    hataEmbed,
    uyarıEmbed,
    logEmbed
};
