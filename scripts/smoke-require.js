/**
 * MARVEX — require smoke test.
 * Tüm modülleri gerçekten yükleyerek yanlış import/destructuring
 * hatalarını yakalar. Botu başlatmaz; TOKEN gerekmez.
 */
const path = require('node:path');

process.env.DATA_DIR = require('node:fs').mkdtempSync(
    require('node:path').join(require('node:os').tmpdir(), 'marvex-smoke-')
);

const dosyalar = [
    'utils/db',
    'utils/embeds',
    'utils/guvenlik',
    'utils/owner-notice',
    'services/storage',
    'services/datastore-events',
    'services/sunucuYedek',
    'events/antibot',
    'events/gelismislog',
    'events/girisCikis',
    'events/korumasistemleri',
    'commands/ping',
    'commands/ban',
    'commands/kick',
    'commands/mute',
    'commands/unmute',
    'commands/sil',
    'commands/banlist',
    'commands/koruma',
    'commands/log',
    'commands/giris-cikis',
    'commands/destek',
    'commands/ses-paneli',
    'commands/duyuru',
    'commands/sunucu-bilgi',
    'commands/kullanici-bilgi',
    'commands/datastore'
];

let hata = 0;

for (const dosya of dosyalar) {
    try {
        const mod = require(path.join(__dirname, '..', dosya));
        const isCommand = dosya.startsWith('commands/');
        if (isCommand && (!mod.data || typeof mod.execute !== 'function')) {
            throw new Error('data/execute export eksik');
        }
        if (dosya.startsWith('events/') && typeof mod !== 'function') {
            throw new Error('event modülü fonksiyon değil');
        }
        console.log('  ✅ ' + dosya);
    } catch (error) {
        console.error('  ❌ ' + dosya + ' -> ' + error.message);
        hata++;
    }
}

// Slash command JSON üretimi (toJSON) da çalışmalı.
try {
    const fs = require('node:fs');
    const commandsPath = path.join(__dirname, '..', 'commands');
    let sayi = 0;
    for (const dosya of fs.readdirSync(commandsPath).filter(n => n.endsWith('.js'))) {
        const komut = require(path.join(commandsPath, dosya));
        komut.data.toJSON();
        sayi++;
    }
    console.log(`  ✅ ${sayi} slash komutunun JSON şeması üretildi`);
} catch (error) {
    console.error('  ❌ slash komut JSON üretimi: ' + error.message);
    hata++;
}

if (hata > 0) {
    console.error(`❌ ${hata} modül hatası.`);
    process.exit(1);
}
console.log('✅ Tüm modüller yüklendi (require smoke testi geçti).');
