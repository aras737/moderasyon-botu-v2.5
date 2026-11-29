/**
 * MARVEX — veri deposu yaşam döngüsü olayları.
 * - Bot sunucudan atıldığında o sunucunun ayarlarını temizler.
 * - Kapanışta bekleyen yazmaları diske zorlar.
 */
const Storage = require('./storage');

module.exports = client => {
    client.on('guildDelete', guild => {
        try {
            Storage.deleteGuild(guild.id);
            console.log(`🧹 [STORAGE] Sunucu verileri temizlendi: ${guild.name} (${guild.id})`);
        } catch (error) {
            console.error('❌ [STORAGE] Sunucu verileri temizlenemedi:', error.message);
        }
    });

    process.once('SIGTERM', () => {
        try {
            Storage.flushQueuedLogs();
        } catch {
            // Kapanış akışındaki hatalar index.js tarafından yönetilir.
        }
    });
};
