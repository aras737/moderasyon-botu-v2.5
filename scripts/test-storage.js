/**
 * MARVEX — storage servisi bağımsız testi.
 * Geçici bir DATA_DIR ile:
 *   1. Ayar yazma/okuma (get/setGuildSetting, varsayılan değer)
 *   2. Kalıcılık: yeni instance aynı dosyadan okur
 *   3. deleteGuild temizliği
 *   4. flushQueuedLogs anında yazma davranışı
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const geciciDizin = fs.mkdtempSync(path.join(os.tmpdir(), 'marvex-storage-test-'));
process.env.DATA_DIR = geciciDizin;

// storage.js require edilmeden ÖNCE DATA_DIR ayarlanmalı.
delete require.cache[require.resolve('../services/storage')];
const Storage = require('../services/storage');

let hataSayisi = 0;

function kontrol(kosul, mesaj) {
    if (kosul) {
        console.log('  ✅ ' + mesaj);
    } else {
        console.error('  ❌ ' + mesaj);
        hataSayisi++;
    }
}

console.log('[TEST] MARVEX storage servisi testi başlıyor...');

// 1. Ayar yazma / okuma
Storage.setGuildSetting('123456789012345678', 'guardAktif', true);
const okunan = Storage.getGuildSetting('123456789012345678', 'guardAktif', false);
kontrol(okunan === true, 'setGuildSetting -> getGuildSetting doğru değer döndürür');

const varsayilan = Storage.getGuildSetting('123456789012345678', 'olmayanAnahtar', 'varsayilan');
kontrol(varsayilan === 'varsayilan', 'Tanımsız anahtar varsayılan değeri döndürür');

// 2. flush + kalıcılık
const flushSayisi = Storage.flushQueuedLogs();
kontrol(flushSayisi >= 1, 'flushQueuedLogs bekleyen yazıları zorlar (' + flushSayisi + ' sunucu)');

kontrol(fs.existsSync(Storage.STORAGE_FILE), 'storage.json diske yazıldı');

delete require.cache[require.resolve('../services/storage')];
const Storage2 = require('../services/storage');
const tekrarOkunan = Storage2.getGuildSetting('123456789012345678', 'guardAktif', false);
kontrol(tekrarOkunan === true, 'Yeni instance diske yazılan değeri okur (kalıcılık)');

// 3. Guild data (talep kayıtları vb.)
Storage2.setGuildData('123456789012345678', 'destekKayitlari', { kanal: { acik: true } });
Storage2.flushQueuedLogs();
const kayit = Storage2.getGuildData('123456789012345678', 'destekKayitlari', null);
kontrol(kayit?.kanal?.acik === true, 'setGuildData/getGuildData veriyi korur');

// 4. deleteGuild
Storage2.setGuildSetting('987654321098765432', 'logKanal', '555');
Storage2.flushQueuedLogs();
Storage2.deleteGuild('987654321098765432');
Storage2.flushQueuedLogs();
const silinenSonrası = Storage2.getGuildSetting('987654321098765432', 'logKanal', null);
kontrol(silinenSonrası === null, 'deleteGuild sunucu verisini temizler');

// 5. Ayarlar bütünlüğü
const ayarlar = Storage2.getGuildSettings('123456789012345678');
kontrol(ayarlar.guardAktif === true && 'destekKayitlari' in ayarlar === false,
    'getGuildSettings yalnızca ayarları döndürür (veri ayrı tutulur)');

if (hataSayisi > 0) {
    console.error(`❌ [TEST] ${hataSayisi} kontrol başarısız.`);
    process.exit(1);
}

console.log('✅ [TEST] Tüm storage testleri geçti.');
fs.rmSync(geciciDizin, { recursive: true, force: true });
