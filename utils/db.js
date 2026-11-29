/**
 * MARVEX — ayar katmanı sarmalayıcı.
 * Korumalı dosyalar (events/korumasistemleri.js, services/sunucuYedek.js)
 * bu API'yi kullanır: ayarGetir(guildId, anahtar, varsayilan) /
 * ayarKaydet(guildId, anahtar, deger). Arayüz değiştirilemez.
 */
const Storage = require('../services/storage');

/**
 * Ayar kaydeder
 * @param {string} guildId - Sunucu ID
 * @param {string} anahtar - Ayar anahtarı
 * @param {any} deger - Ayar değeri
 */
function ayarKaydet(guildId, anahtar, deger) {
    Storage.setGuildSetting(guildId, anahtar, deger);
}

/**
 * Ayar getirir
 * @param {string} guildId - Sunucu ID
 * @param {string} anahtar - Ayar anahtarı
 * @param {any} varsayilan - Varsayılan değer
 */
function ayarGetir(guildId, anahtar, varsayilan = null) {
    return Storage.getGuildSetting(guildId, anahtar, varsayilan);
}

/**
 * Sunucunun tüm ayarlarını getirir
 * @param {string} guildId - Sunucu ID
 */
function sunucuAyarlariniGetir(guildId) {
    return Storage.getGuildSettings(guildId);
}

/**
 * Sunucunun ayarlarını siler
 * @param {string} guildId - Sunucu ID
 */
function sunucuSil(guildId) {
    Storage.deleteGuild(guildId);
}

module.exports = {
    ayarKaydet,
    ayarGetir,
    sunucuAyarlariniGetir,
    sunucuSil
};
