# MARVEX — Discord Moderasyon ve Güvenlik Botu

MARVEX; Anti-Raid / Anti-Nuke koruması, Anti-Bot savunması, otomatik sunucu
yedeği, gelişmiş log, giriş/çıkış, destek talebi (ticket), geçici ses odaları
ve eksiksiz moderasyon komutları sunan Discord.js v14 botudur.

## Kurulum

```bash
cp .env.example .env   # TOKEN ve BOT_OWNER_ID değerlerini doldur
npm ci
npm run check          # sözdizimi + statik + storage testleri
npm start
```

Gerekli Node.js sürümü: **20.x**

## Ortam Değişkenleri

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `TOKEN` | ✅ | Discord bot token'ı |
| `BOT_OWNER_ID` | önerilir | Açılış bildirimi ve Guard müdahale raporlarının DM ile gittiği hesap |
| `DATA_DIR` | opsiyonel | Kalıcı veri dizini (Render'da Persistent Disk bağlıysa `/var/data`) |
| `PORT` | opsiyonel | Sağlık sunucusu portu (Render otomatik sağlar) |

## Güvenlik Sistemleri

### Anti-Raid / Anti-Nuke (Guard) — `events/korumasistemleri.js` 🔒
**KORUMALI DOSYA** — içerik birebir korunur, izinsiz değiştirilemez.
- Denetim kaydı (audit log gateway) tabanlı izleme: kanal/rol oluşturma-silme-düzenleme,
  ban, kick, webhook, emoji/çıkartma silme, toplu mesaj silme, otomatik moderasyon kuralları…
- **1 saniyede 5 korumalı işlem** eşiği aşıldığında: saldırganı uzaklaştırır (ban → kick),
  son güvenli yedekten sunucuyu geri yükler, saldırı artığı kanal/rolleri temizler.
- Guard açık sunucularda 60 saniyede bir otomatik yedek alır.
- Sunucu sahibine ve `BOT_OWNER_ID` hesabına DM raporu + log kanalına yönetici etiketli bildirim.
- `/koruma ac` ile aktifleşir. Bot rolünü yönetici rollerin **üzerine** taşımayı unutma.

### Sunucu Yedekleme — `services/sunucuYedek.js` 🔒
**KORUMALI DOSYA** — içerik birebir korunur, izinsiz değiştirilemez.
- Rolleri, kanalları, izinleri, kategori ilişkilerini, forum etiketlerini yedekler.
- Geri yükleme: eksikleri yeniden oluşturur, mevcutları düzeltir, sıraları korur,
  2 saat içinde alınmış yedeklerde saldırı artıklarını temizler.

### Anti-Bot — `events/antibot.js`
- Sahip dışı bir yetkili bot eklediğinde bot geçici çıkarılır; sunucu sahibine
  DM ile karar paneli gider (güvenli listeye al / reddet+yasakla).
- Denetim kaydı doğrulanamazsa yanlış kişiye işlem yapılmaz.

## Komutlar

| Komut | Yetki | Açıklama |
|---|---|---|
| `/koruma ac / kapat / durum / yedek-al` | Yönetici | Anti-Raid/Anti-Nuke sistemi |
| `/ban` | Üyeleri Yasakla | Üye yasaklama (mesaj silme seçeneğiyle) |
| `/banlist` | Üyeleri Yasakla | Yasaklı listesi (sayfalı) |
| `/kick` | Üyeleri At | Üye atma |
| `/mute` | Üyeleri Sustur | Zaman aşımı (1dk–28g) |
| `/unmute` | Üyeleri Sustur | Susturma kaldırma |
| `/sil` | Mesajları Yönet | Toplu mesaj silme (2–100) |
| `/log kanal / durum / kapat / ses` | Yönetici | Gelişmiş log sistemi |
| `/giris-cikis kanal / kapat / durum` | Yönetici | Giriş/çıkış mesajları |
| `/destek kur / ekle` | Yönetici | Ticket sistemi |
| `/ses-paneli kur / kapat / durum` | Yönetici | Geçici ses odaları |
| `/duyuru` | Sunucuyu Yönet | Embed duyuru |
| `/sunucu-bilgi`, `/kullanici-bilgi` | — | Bilgi komutları |
| `/datastore liste / sil` | Yönetici | Veri ayarları yönetimi |
| `/ping` | — | Gecikme/durum |

## Render'a Dağıtım

1. Bu depoyu GitHub'a push et (main dalı).
2. Render'da **New → Web Service** → depoyu bağla. `render.yaml` hazır yapılandırmayı sağlar.
3. Ortam değişkenlerini ekle: `TOKEN`, `BOT_OWNER_ID` (ve ücretli disk varsa `DATA_DIR=/var/data`).
4. Build: `npm ci && npm run check` — Start: `npm start` — Health check: `/health`.

> ⚠️ Render **free** planda dosya sistemi kalıcı değildir; yeniden deploy/restart/uyku sonrası
> `data/storage.json` sıfırlanabilir (ayarlar + Guard kurtarma yedeği dahil). Kalıcılık için
> ücretli plana **Persistent Disk** ekleyip `DATA_DIR=/var/data` ayarla.

## Veri Modeli

Tüm veri `data/storage.json` içinde (veya `DATA_DIR`):
- **Ayarlar** (`utils/db` arayüzü): `guardAktif`, `guardYedekBloke`, `guvenliBotlar`,
  `logKanal`, `sesLog`, `girisCikisKanal`, `destekKanal`, `destekKategori`, `sesPanelKanal`, …
- **Sunucu verisi**: destek talebi kayıtları, geçici ses odası eşlemeleri.
- Yazmalar kuyruklu ve atomik (`.tmp` + `rename`); kapanışta `flushQueuedLogs()` zorlanır.

## Geliştirme Akışı

- Kod değişiklikleri `develop` dalında yapılır; `npm run check` ve CI (GitHub Actions)
  başarılı olmadan `main`'e birleştirilmez.
- `events/korumasistemleri.js` ve `services/sunucuYedek.js` **korumalıdır**; yalnızca
  depo sahibinin açık yazılı izniyle değiştirilebilir.
