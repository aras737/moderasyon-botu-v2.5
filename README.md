# MARVEX — Discord Sunucu Yönetimi

MARVEX, discord.js v14 tabanlı Türkçe moderasyon ve topluluk yönetim botudur. Sunucu ayarları tek bir **/panel** ekranından yönetilir.

## Yönetim merkezi
- Karşılama: Yeni üyelere otomatik hoş geldin DM’i, karşılama kanalı ve otomatik rol.
- Kayıtlar: Moderasyon, üye değişiklikleri ve güvenlik olaylarının tek kayıt kanalında toplanması.
- Güvenlik: Guard, Anti-Bot, güvenli yetkili listesi ve sunucu yedeği.
- AutoMod: Spam, bağlantı, Discord daveti ve aşırı büyük harf filtreleri.
- Ses odaları: Üye tetikleyici kanala katılınca kişisel oda oluşturma ve boş odaları temizleme.

Ayar komutlarının tamamı /panel içine taşınır. Moderasyon (/ban, /kick, /mute, /unmute, /uyar, /sicil) ve topluluk (/destek, /cekilis, /duyuru, /oneri) komutları ayrı tutulur.

## Kurulum
1. Node.js 20 kullan.
2. npm install
3. Ortam değişkenlerine TOKEN ekle.
4. npm run check
5. npm start

## Ortam değişkenleri
- TOKEN: Discord bot tokenı; gizli tutulmalı.
- BOT_OWNER_ID: Bot sahibinin Discord kullanıcı ID'si; güvenlik uyarıları bu hesaba da DM gönderir.
- DATA_DIR: Kalıcı veri klasörü; Render'da kalıcı disk bağlanmalıdır.

## Discord Developer Portal
Üye giriş/çıkış, otomatik rol ve Anti-Bot için Server Members Intent; mesaj filtreleri ve XP için Message Content Intent etkin olmalıdır.

## Güvenlik
Guard eşik tabanlı Anti-Nuke denetimi uygular. Anti-Raid toplu katılımı algılar ve yöneticilere bildirir; otomatik toplu üye atma yapmaz. Kurtarma yalnızca kaydedilmiş yedekteki ve Discord API ile yeniden oluşturulabilen öğeleri kapsar. Botun rolünü gerekli yönetim rollerinin üzerine taşı ve yalnızca ihtiyaç duyulan izinleri ver.
