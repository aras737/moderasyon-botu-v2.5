# MARVEX Discord Bot

MARVEX, discord.js v14 tabanlı Türkçe sunucu yönetimi, moderasyon ve güvenlik botudur.

## Sistemler
- Moderasyon: ban, kick, timeout, uyarı, sicil ve işlem kayıtları
- Güvenlik: Guard (Anti-Nuke temel eşik denetimi), Anti-Bot ve güvenli listeler
- AutoMod: spam, bağlantı, Discord daveti ve aşırı büyük harf filtreleri
- Yönetim: log, giriş/çıkış, duyuru, ticket ve geçici ses odaları
- Bilgi: kullanıcı, sunucu, istatistik, ping ve yardım komutları

## Kurulum
1. Node.js 20 kullan.
2. npm install
3. .env dosyasına TOKEN ekle.
4. npm run check
5. npm start

## Ortam değişkenleri
- TOKEN: Discord bot tokenı (gizli tut; asla Git'e gönderme)
- BOT_OWNER_ID: Bot sahibinin Discord kullanıcı ID'si
- DATA_DIR: Kalıcı veri klasörü; Render'da kalıcı disk bağla
- MARVEX_EMOJI: İsteğe bağlı özel emoji biçimi; ör. <:marvex:123456789012345678>

## Discord Developer Portal
AutoMod mesaj içeriğini analiz edebilmek için Message Content Intent etkin olmalıdır. Üye giriş/çıkış ve Anti-Bot için Server Members Intent etkin olmalıdır. Kodda gerekli Gateway intentleri tanımlıdır; Portal'da da açılmalıdır.

## Render
Render Free disk kalıcı değildir. DATA_DIR için ücretli/persistent disk veya harici kalıcı veritabanı gerekir; aksi durumda yeniden dağıtım/uyku sonrası JSON verileri kaybolabilir.

## Güvenlik notu
Guard eşik tabanlı koruma sağlar; her saldırıyı yakalayacağı garanti edilemez. Botun rolünü yönetilecek rollerin ve üyelerin üstünde tut, yalnızca gerekli yetkileri ver ve güvenli listeyi dikkatli yönet.
