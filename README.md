# MARVEX — Discord Moderasyon ve Güvenlik Botu

MARVEX, Discord.js v14 ve Node.js 20 tabanlı Türkçe moderasyon botudur. Geliştirme ayrı `marvex-rebuild` dalında yürütülür.

## Kurulum
```bash
cp .env.example .env
npm install
npm run check
npm start
```

## Ortam değişkenleri
| Değişken | Gerekli | Açıklama |
|---|---|---|
| TOKEN | Evet | Discord bot token'ı |
| BOT_OWNER_ID | Önerilir | Anti-Bot / Guard bildirimlerinin gönderileceği bot sahibi |
| PORT | Hayır | Sağlık sunucusu portu (varsayılan 3000) |
| DATA_DIR | Hayır | JSON veri dizini (varsayılan ./data) |

## İlk sürümde bulunan komutlar
- `/ping`, `/sunucu-bilgi`, `/kullanici-bilgi`
- `/ban`, `/banlist`, `/kick`, `/mute`, `/unmute`, `/sil`, `/uyar`, `/uyarilar`, `/uyari-sil`
- `/koruma ac|kapat|durum|yedek-al|geri-yukle`
- `/antibot ac|kapat|durum|guvenli-ekle|guvenli-sil`
- `/log kanal|durum|kapat`
- `/giris-cikis kanal|durum|kapat`
- `/destek kur|kapat`
- `/ses-paneli kur|durum|kapat`
- `/duyuru`, `/datastore liste|sil`

## Güvenlik
- Ban/kick/mute/unmute işlemlerinde yetki ve rol hiyerarşisi kontrol edilir.
- Guard; audit-log tabanlı kanal/rol/webhook/ban/kick vb. işlemleri izler. 1 saniyede aynı yetkiliden 5 korumalı işlem algılanırsa yasaklama dener ve bildirim gönderir.
- Guard açıldığında ilk yedek alınır; açık kaldığı sürece 60 saniyede bir yapı yedeği yenilenir.
- `/koruma geri-yukle` son yedekten eksik rol ve kanalları geri kurmayı dener. Mevcut kaynakları silmez; kurtarma sonuçları komut yanıtında raporlanır.
- Anti-Bot, etkinleştirildiğinde yetkisiz bot ekleme denetimi yapar; audit kaydı doğrulanamazsa işlem uygulamaz.
- Ticket sistemi destek rolüyle sınırlandırılabilir; kullanıcı kendi ticketını kapatabilir. Geçici ses odaları boş kalınca temizlenir.
- JSON yazımları kuyruklu ve atomiktir. Render Free dosya sistemi kalıcı değildir; kalıcı veri için Persistent Disk gerekir.

## Discord Developer Portal
Bot için Server Members Intent etkin olmalıdır (giriş/çıkış ve bot ekleme kontrolleri). Gerekli bot izinleri: View Audit Log, Manage Roles, Manage Channels, Manage Webhooks, Ban Members, Kick Members, Moderate Members, Manage Messages, Send Messages, Embed Links, Read Message History, Connect ve Move Members. Bot rolünü yöneteceği rollerin üstüne taşı.

## Render
Blueprint `render.yaml` ile Web Service kurulabilir. Build: `npm install && npm run check`; Start: `npm start`; Health: `/health`. `TOKEN` ve `BOT_OWNER_ID` değerlerini Render Environment bölümüne ekle. Free plan veriyi kalıcı saklamaz.

## Test
`npm run check` bütün JavaScript dosyalarını `node --check` ile tarar ve komut modüllerini yükleyerek slash komut adlarını doğrular. GitHub Actions aynı denetimi Node 20 üzerinde çalıştırır.

## Güvenlik notu
Guard, sunucu yıkımına karşı ek bir savunma katmanıdır; mutlak koruma garantisi vermez. Bot rol sırası, audit-log erişimi, Discord API limitleri ve sunucu izinleri sonucu etkiler. İlk sürüm kurtarma sırasında saldırı artığı kaynakları otomatik silmez.
