# MARVEX — Discord Sunucu Yönetimi

MARVEX, discord.js v14 tabanlı Türkçe moderasyon ve topluluk botudur. Sunucu ayarları **/panel** içindedir.

## Panel
- Karşılama: katılma ve ayrılma mesajı, hoş geldin DM’i, otomatik rol, yeni hesap karantinası.
- Kayıtlar: moderasyon, rol, mesaj ve güvenlik olayları.
- Güvenlik: Guard, Anti-Bot, güvenli liste ve yedek. Guard, güvenli liste ve geri yükleme yalnızca sunucu sahibine açıktır.
- AutoMod: bağlantı, Discord daveti, etiket, flood, zararlı içerik, isteğe bağlı spam ve büyük harf.
- Topluluk: öneri kanalı ve destek rolü.
- Ses: geçici oda. Üye başkalarını taşıyamaz.

Moderasyon komutları ayrı durur. Tekrarlayan `/uyarilar` ve `/oneri kanal` kaldırıldı; sicil ve panel aynı işi görür.

## Kalıcı veri
Bot bellekte çalışır ve her değişikliği kaydeder. `DATABASE_URL` varsa PostgreSQL kaynağıdır; yeniden başlatma ve deploy kayıtları silmez. Adres yoksa `DATA_DIR` içindeki dosya kullanılır. Bu depo ücretli Render kaynağı açmaz.

Güncel maliyet, açmadan önce:
- Render ücretsiz web: disk kalıcı değil, veri gider.
- Render ücretsiz Postgres: 1 GB, 30 gün sonra silinir. Üretim için uygun değil.
- Render Postgres başlangıç: yaklaşık 6 USD/ay. Kalıcı disk yalnızca ücretli instance üzerinde, yaklaşık 7 USD/ay + 0.25 USD/GB.
- Ücretsiz kalıcı yol: Neon veya Supabase Postgres adresini `DATABASE_URL` olarak vermek. Bu depo o kaynağı kendisi açmaz.

## Kurulum
1. Node.js 20 veya üzeri.
2. `npm install`
3. `.env` içine `TOKEN` ve varsa `DATABASE_URL`.
4. `npm run check`
5. `npm start`

Message Content ve Server Members intentleri açık olmalıdır. Bot rolü yönetilecek rollerin üzerinde durmalıdır.

## Güvenlik
Anti-Nuke renk veya konu değişimini saldırı saymaz. Yönetici yetkisi verme ve bot ekleme rolleri alır; toplu kanal veya rol silme yasaklar. Anti-Raid yalnızca uyarır, toplu atmaz. Yedek geri yüklemesi sunucu sahibi, tek kullanımlık onay, sağlama ve sunucu kimliği olmadan çalışmaz. Küçülen otomatik yedek karantinaya alınır ve önceki güvenli yedeğin üzerine yazılmaz. Saldırı sırasında otomatik yedek 30 dakika donar.

AutoMod, `.zip`, `.mov` ve `.cam` takma üst alan adlarını ve punycode (`xn--`) homoglif alan adlarını bağlantı sayar. Yedek dosyasına yazabilen bir saldırganı da engellemek için `MARVEX_BACKUP_SECRET` tanımlayabilirsin; tanımlıyken yedekler HMAC-SHA256 ile imzalanır ve imzasız veya imzası bozuk yedek geri yüklenmez. Secret'ı değiştirirsen eski yedekler imza eşleşmez.
