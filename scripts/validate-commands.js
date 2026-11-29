/**
 * MARVEX — komut dosyalarını statik olarak doğrular.
 * discord.js kurulu olmasa bile çalışır: dosyalar require() edilmez,
 * yalnızca içerik denetlenir (require etme testi node --check ile yapılır).
 *
 * Kontroller:
 *   1. commands/*.js her dosyada SlashCommandBuilder -> .setName(...) bulunmalı
 *   2. execute fonksiyonu tanımlı olmalı
 *   3. requiredPerms alanı (varsa) dizi olmalı
 *   4. Komut adları benzersiz olmalı
 */
const fs = require('node:fs');
const path = require('node:path');

const commandsPath = path.join(__dirname, '..', 'commands');

if (!fs.existsSync(commandsPath)) {
    console.error('❌ [VALIDATE] commands/ klasörü bulunamadı.');
    process.exit(1);
}

const dosyalar = fs.readdirSync(commandsPath).filter(name => name.endsWith('.js')).sort();
if (dosyalar.length === 0) {
    console.error('❌ [VALIDATE] commands/ klasöründe hiç .js dosyası yok.');
    process.exit(1);
}

const gorulenAdlar = new Map();
const hatalar = [];

for (const dosya of dosyalar) {
    const icerik = fs.readFileSync(path.join(commandsPath, dosya), 'utf8');

    const adEslesme = icerik.match(/\.setName\(\s*['"`]([a-z0-9-]+)['"`]\s*\)/);
    if (!adEslesme) {
        hatalar.push(`${dosya}: .setName('komut-adi') bulunamadı.`);
        continue;
    }

    const ad = adEslesme[1];
    if (gorulenAdlar.has(ad)) {
        hatalar.push(`${dosya}: "/${ad}" komut adı ${gorulenAdlar.get(ad)} dosyasında zaten kullanılıyor.`);
        continue;
    }
    gorulenAdlar.set(ad, dosya);

    if (!/execute\s*\(/.test(icerik)) {
        hatalar.push(`${dosya}: execute(interaction) fonksiyonu bulunamadı.`);
    }

    const permsEslesme = icerik.match(/requiredPerms\s*:\s*(\[[^\]]*\]|null|undefined)/);
    if (permsEslesme && permsEslesme[1].trim().startsWith('[') === false) {
        hatalar.push(`${dosya}: requiredPerms bir dizi olmalı.`);
    }
}

if (hatalar.length > 0) {
    console.error('❌ [VALIDATE] Komut doğrulama başarısız:');
    for (const hata of hatalar) console.error('  • ' + hata);
    process.exit(1);
}

console.log(`✅ [VALIDATE] ${dosyalar.length} komut dosyası doğrulandı: ${[...gorulenAdlar.keys()].join(', ')}`);
