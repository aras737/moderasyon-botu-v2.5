'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ChannelSelectMenuBuilder, RoleSelectMenuBuilder, UserSelectMenuBuilder, ChannelType } = require('discord.js');
const { COLORS, reply, emoji, polish } = require('../utils/brand');
const { canManageRole, dangerousStaffRole } = require('../utils/permissions');
const { blockedRole } = require('../events/member');
const backup = require('../services/sunucuYedek');

const PAGES = [['home', 'Genel bakış', 'Tüm sistemlerin durumu'], ['welcome', 'Karşılama ve DM', 'Hoş geldin, ayrılma ve otomatik rol'], ['logs', 'Kayıt kanalı', 'Moderatör ve sistem kayıtları'], ['security', 'Güvenlik', 'Guard, Anti-Bot ve yedek'], ['automod', 'Otomatik moderasyon', 'Bağlantı, davet, spam ve flood'], ['community', 'Topluluk', 'Öneri kanalı ve destek rolü'], ['voice', 'Ses odaları', 'Geçici ses odası sistemi']];
const FILTERS = [['link', 'Bağlantı'], ['invite', 'Davet'], ['mention', 'Etiket'], ['flood', 'Flood'], ['scam', 'Zararlı'], ['spam', 'Spam'], ['caps', 'Büyük harf']];
const AGES = [0, 3, 7, 14];

function automodState(raw) {
  return { spam: Boolean(raw?.spam), caps: Boolean(raw?.caps), link: raw?.link !== false, invite: raw?.invite !== false, mention: raw?.mention !== false, flood: raw?.flood !== false, scam: raw?.scam !== false };
}
function isOwner(i) { return Boolean(i.guild && (i.user.id === i.guild.ownerId || (process.env.BOT_OWNER_ID && i.user.id === process.env.BOT_OWNER_ID))); }
function isAdmin(i) { return Boolean(i.guild && (i.memberPermissions?.has(PermissionFlagsBits.Administrator) || isOwner(i))); }
function toggle(id, label, on, client, key) { return new ButtonBuilder().setCustomId(id).setLabel(label.slice(0, 80)).setEmoji(emoji(client, on ? 'cevrimici' : (key || 'cevrimdisi'))).setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary); }
function channel(id) { return id ? '<#' + id + '>' : 'Ayarlanmadı'; }
function role(id) { return id ? '<@&' + id + '>' : 'Ayarlanmadı'; }
function ageLabel(value) { return value ? value + ' gün' : 'kapalı'; }
function shell(client, guild, page, embed, extra) {
  const menu = new StringSelectMenuBuilder().setCustomId('panel-nav:' + guild.id).setPlaceholder('Yönetim bölümünü seç').addOptions(PAGES.map(([value, label, description]) => ({ value, label, description, default: value === page })));
  return { embeds: polish(client, [embed]), components: [new ActionRowBuilder().addComponents(menu), ...extra] };
}
function buildPanel(client, guild, page = 'home') {
  const s = client.storage;
  const cfg = s.getAll(guild.id).settings;
  const filters = automodState(s.get(guild.id, 'automod', {}));
  const e = new EmbedBuilder().setColor(COLORS.dark).setAuthor({ name: 'MARVEX  /  CONTROL CENTER', iconURL: client.user.displayAvatarURL() }).setFooter({ text: guild.name + '  •  Yönetim paneli' }).setTimestamp();
  const rows = [];
  if (page === 'welcome') {
    const dm = s.get(guild.id, 'welcomeDM', true);
    const age = s.get(guild.id, 'minAccountDays', null);
    e.setTitle('Karşılama ve üye deneyimi').setDescription('Katılma, ayrılma ve hoş geldin DM’i bu kanala ve üyenin özel mesajına gider. Yeni hesap eşiği açılırsa o üye otomatik rol yerine karantina rolü alır.').addFields({ name: 'Karşılama kanalı', value: channel(cfg.girisCikisKanal), inline: true }, { name: 'Otomatik rol', value: role(cfg.autoRoleId), inline: true }, { name: 'Hoş geldin DM’i', value: dm ? 'Açık' : 'Kapalı', inline: true }, { name: 'Yeni hesap eşiği', value: ageLabel(age), inline: true }, { name: 'Karantina rolü', value: role(cfg.karantinaRol), inline: true });
    rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:' + guild.id + ':girisCikisKanal').setPlaceholder('Karşılama kanalını seç').setChannelTypes(ChannelType.GuildText)));
    rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-role:' + guild.id + ':autoRoleId').setPlaceholder('Otomatik rolü seç')));
    rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-role:' + guild.id + ':karantinaRol').setPlaceholder('Yeni hesap karantina rolü')));
    rows.push(new ActionRowBuilder().addComponents(toggle('panel-toggle:' + guild.id + ':welcomeDM', 'DM: ' + (dm ? 'Açık' : 'Kapalı'), dm, client), new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':girisCikisKanal').setLabel('Kanalı temizle').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':autoRoleId').setLabel('Otomatik rolü sil').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':karantinaRol').setLabel('Karantinayı sil').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('panel-age:' + guild.id).setLabel('Eşik: ' + ageLabel(age)).setStyle(ButtonStyle.Primary)));
  } else if (page === 'logs') {
    e.setTitle('Kayıt ve denetim kanalı').setDescription('Moderasyon, üye, mesaj ve güvenlik olayları bu kanala yazılır.').addFields({ name: 'Aktif kayıt kanalı', value: channel(cfg.logKanal) });
    rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:' + guild.id + ':logKanal').setPlaceholder('Kayıt kanalını seç').setChannelTypes(ChannelType.GuildText)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':logKanal').setLabel('Kayıt kanalını temizle').setStyle(ButtonStyle.Danger)));
  } else if (page === 'security-safe') {
    const safe = s.get(guild.id, 'guvenliKisiler', []);
    const safeRoles = s.get(guild.id, 'guvenliRoller', []);
    e.setTitle('Güvenli listeler').setDescription('Bu listedekiler Anti-Nuke cezasından muaftır. Listeyi yalnızca sunucu sahibi değiştirebilir. En fazla 15 hesap ve 8 rol.').addFields({ name: 'Hesap', value: String(Array.isArray(safe) ? safe.length : 0), inline: true }, { name: 'Rol', value: String(Array.isArray(safeRoles) ? safeRoles.length : 0), inline: true });
    rows.push(new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('panel-safe-add:' + guild.id).setPlaceholder('Güvenli yetkili ekle')));
    rows.push(new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('panel-safe-remove:' + guild.id).setPlaceholder('Güvenli yetkiliyi kaldır')));
    rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-safe-role-toggle:' + guild.id).setPlaceholder('Güvenli rol ekle veya çıkar')));
  } else if (page === 'security') {
    e.setTitle('Güvenlik merkezi').setDescription('Anti-Raid toplu ve yeni hesap girişini bildirir; kimseyi otomatik atmaz. Tek yönetici yetkisi verme rolleri alır, toplu silme yasaklar. Geri yükleme yalnızca sunucu sahibine açıktır.').addFields({ name: 'Guard / Anti-Nuke', value: cfg.guardAktif ? 'Açık' : 'Kapalı', inline: true }, { name: 'Anti-Bot', value: cfg.antiBotAktif ? 'Açık' : 'Kapalı', inline: true }, { name: 'Son güvenli yedek', value: backup.latestTrusted(guild.id) ? '<t:' + Math.floor(backup.latestTrusted(guild.id).createdAt / 1000) + ':R>' : 'Yok', inline: true });
    rows.push(new ActionRowBuilder().addComponents(toggle('panel-toggle:' + guild.id + ':guardAktif', 'Guard: ' + (cfg.guardAktif ? 'Açık' : 'Kapalı'), Boolean(cfg.guardAktif), client, 'koruma1'), toggle('panel-toggle:' + guild.id + ':antiBotAktif', 'Anti-Bot: ' + (cfg.antiBotAktif ? 'Açık' : 'Kapalı'), Boolean(cfg.antiBotAktif), client, 'koruma1')));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-backup:' + guild.id + ':create').setLabel('Sunucu yedeği al').setEmoji(emoji(client, 'kagit')).setStyle(ButtonStyle.Primary), new ButtonBuilder().setCustomId('panel-backup:' + guild.id + ':restore').setLabel('Yedekten geri yükle').setEmoji(emoji(client, 'taklit')).setStyle(ButtonStyle.Danger)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-page:' + guild.id + ':security-safe').setLabel('Güvenli listeler').setEmoji(emoji(client, 'koruma1')).setStyle(ButtonStyle.Secondary)));
  } else if (page === 'automod') {
    e.setTitle('Otomatik moderasyon').setDescription('Bağlantı, davet, etiket, flood ve zararlı içerik varsayılan olarak açıktır. Spam ve büyük harf isteğe bağlıdır. Bağlantı kanalında yalnızca bağlantı filtresi susar; davet engeli durur.').addFields({ name: 'Filtreler', value: FILTERS.map(([key, name]) => (filters[key] ? 'Açık' : 'Kapalı') + ' · ' + name).join('\n') }, { name: 'Bağlantıya izin verilen kanal', value: channel(cfg.linkKanal) });
    rows.push(new ActionRowBuilder().addComponents(...FILTERS.slice(0, 5).map(([key, name]) => toggle('panel-filter:' + guild.id + ':' + key, name, Boolean(filters[key]), client, key === 'link' || key === 'invite' ? 'kuresel' : 'koruma1'))));
    rows.push(new ActionRowBuilder().addComponents(...FILTERS.slice(5).map(([key, name]) => toggle('panel-filter:' + guild.id + ':' + key, name, Boolean(filters[key]), client, 'sil'))));
    rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:' + guild.id + ':linkKanal').setPlaceholder('Bağlantıya izin verilen kanal').setChannelTypes(ChannelType.GuildText)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':linkKanal').setLabel('Bağlantı istisnasını kaldır').setStyle(ButtonStyle.Secondary)));
  } else if (page === 'community') {
    e.setTitle('Topluluk araçları').setDescription('Öneri kanalı ve ticket destek rolü burada durur. Destek paneli göndermek için /destek kur kullanılır.').addFields({ name: 'Öneri kanalı', value: channel(cfg.oneriKanal), inline: true }, { name: 'Destek rolü', value: role(cfg.destekRol), inline: true });
    rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:' + guild.id + ':oneriKanal').setPlaceholder('Öneri kanalını seç').setChannelTypes(ChannelType.GuildText)));
    rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-role:' + guild.id + ':destekRol').setPlaceholder('Destek rolünü seç')));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':oneriKanal').setLabel('Öneri kanalını sil').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':destekRol').setLabel('Destek rolünü sil').setStyle(ButtonStyle.Secondary)));
  } else if (page === 'voice') {
    e.setTitle('Geçici ses odaları').setDescription('Üye seçilen ses kanalına katılınca kendi odası açılır. Oda boşalınca silinir. Üye, başkalarını taşıma yetkisi almaz.').addFields({ name: 'Oda oluşturma kanalı', value: channel(cfg.sesPanelKanal) });
    rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:' + guild.id + ':sesPanelKanal').setPlaceholder('Tetikleyici ses kanalını seç').setChannelTypes(ChannelType.GuildVoice)));
    rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:' + guild.id + ':sesPanelKanal').setLabel('Ses odası sistemini kaldır').setStyle(ButtonStyle.Danger)));
  } else {
    page = 'home';
    e.setTitle('Sunucu kontrol merkezi').setDescription('Ayarlar, sicil, XP, ticket ve çekiliş kayıtları seçilen kalıcı depoya yazılır. Render ücretsiz diski yeniden başlatınca silinir; DATABASE_URL tanımlı değilse kayıtlar kalıcı değildir.').addFields(
      { name: 'Karşılama', value: channel(cfg.girisCikisKanal) + '\nDM: **' + (s.get(guild.id, 'welcomeDM', true) ? 'Açık' : 'Kapalı') + '**\nRol: ' + role(cfg.autoRoleId), inline: true },
      { name: 'Kayıtlar', value: channel(cfg.logKanal), inline: true },
      { name: 'Güvenlik', value: 'Guard: **' + (cfg.guardAktif ? 'Açık' : 'Kapalı') + '**\nAnti-Bot: **' + (cfg.antiBotAktif ? 'Açık' : 'Kapalı') + '**', inline: true },
      { name: 'AutoMod', value: FILTERS.filter(([key]) => filters[key]).length + ' / ' + FILTERS.length + ' filtre açık', inline: true },
      { name: 'Depo', value: client.storage.getPersistence ? (client.storage.getPersistence().durable ? 'Kalıcı' : 'Uçucu') : 'Bilinmiyor', inline: true },
      { name: 'Ses odaları', value: channel(cfg.sesPanelKanal), inline: true }
    );
  }
  return shell(client, guild, page, e, rows);
}
function pageFor(key) {
  if (['girisCikisKanal', 'autoRoleId', 'welcomeDM', 'karantinaRol', 'minAccountDays'].includes(key)) return 'welcome';
  if (key === 'logKanal') return 'logs';
  if (key === 'sesPanelKanal') return 'voice';
  if (key === 'oneriKanal' || key === 'destekRol') return 'community';
  if (key === 'linkKanal') return 'automod';
  if (key === 'security-safe') return 'security-safe';
  return 'security';
}
async function handle(i, client) {
  const parts = i.customId.split(':');
  const kind = parts[0];
  const gid = parts[1];
  const key = parts[2];
  if (!i.guild || gid !== i.guildId) return i.reply({ content: 'Bu panel başka bir sunucuya ait.', ephemeral: true });
  if (!isAdmin(i)) return i.reply({ content: 'Bu paneli yalnızca sunucu yöneticileri kullanabilir.', ephemeral: true });
  const ownerOnly = ['panel-toggle', 'panel-safe-add', 'panel-safe-remove', 'panel-safe-role-toggle'].includes(kind) || (kind === 'panel-backup' && key === 'restore') || kind === 'panel-backup-pick' || kind === 'panel-backup-confirm';
  if (ownerOnly && kind === 'panel-toggle' && key === 'welcomeDM') { /* welcome toggle is admin */ }
  else if ((kind === 'panel-toggle' && key !== 'welcomeDM') || ['panel-safe-add', 'panel-safe-remove', 'panel-safe-role-toggle', 'panel-backup-pick', 'panel-backup-confirm'].includes(kind) || (kind === 'panel-backup' && key === 'restore')) {
    if (!isOwner(i)) return i.reply({ content: 'Guard, güvenli liste ve geri yükleme yalnızca sunucu sahibine açıktır.', ephemeral: true });
  }
  if (kind === 'panel-nav') {
    const next = PAGES.some(([value]) => value === i.values[0]) ? i.values[0] : 'home';
    return i.update(buildPanel(client, i.guild, next));
  }
  if (kind === 'panel-page') return i.update(buildPanel(client, i.guild, key === 'security-safe' ? 'security-safe' : 'home'));
  if (kind === 'panel-channel') {
    if (!['girisCikisKanal', 'logKanal', 'sesPanelKanal', 'oneriKanal', 'linkKanal'].includes(key)) return i.reply({ content: 'Geçersiz kanal ayarı.', ephemeral: true });
    await client.storage.set(gid, key, i.values[0]);
    return i.update(buildPanel(client, i.guild, pageFor(key)));
  }
  if (kind === 'panel-role') {
    if (!['autoRoleId', 'karantinaRol', 'destekRol'].includes(key)) return i.reply({ content: 'Geçersiz rol ayarı.', ephemeral: true });
    const selected = await i.guild.roles.fetch(i.values[0]).catch(() => null);
    const member = await i.guild.members.fetch(i.user.id).catch(() => null);
    if (!selected || !member || !canManageRole(i.guild, member, selected)) return i.reply({ content: 'Bu rol verilemez. Botun rol sırasını kontrol et.', ephemeral: true });
    if ((key === 'autoRoleId' || key === 'karantinaRol') && blockedRole(selected)) return i.reply({ content: 'Otomatik ve karantina rolleri yönetici veya moderasyon yetkisi taşıyamaz.', ephemeral: true });
    if (key === 'destekRol' && dangerousStaffRole(selected)) return i.reply({ content: 'Destek rolü yönetici, rol yönetme veya herkesi etiketleme yetkisi taşıyamaz.', ephemeral: true });
    await client.storage.set(gid, key, selected.id);
    return i.update(buildPanel(client, i.guild, pageFor(key)));
  }
  if (kind === 'panel-toggle') {
    if (!['guardAktif', 'antiBotAktif', 'welcomeDM'].includes(key)) return i.reply({ content: 'Geçersiz ayar.', ephemeral: true });
    const next = !client.storage.get(gid, key, key === 'welcomeDM');
    if ((key === 'guardAktif' || key === 'antiBotAktif') && !isOwner(i)) return i.reply({ content: 'Bu anahtar yalnızca sunucu sahibine açıktır.', ephemeral: true });
    if (key === 'guardAktif' && next) {
      await i.deferUpdate();
      try {
        const snap = await backup.create(i.guild, { source: 'manual' });
        await client.storage.set(gid, key, true);
        await i.followUp({ content: 'Guard etkinleştirildi. İlk yedek alındı (' + snap.roles.length + ' rol, ' + snap.channels.length + ' kanal).', ephemeral: true });
      } catch (error) { await i.followUp({ content: 'Guard etkinleştirilemedi; yedek alınamadı: ' + String(error.message || error).slice(0, 300), ephemeral: true }); }
      return i.editReply(buildPanel(client, i.guild, 'security'));
    }
    await client.storage.set(gid, key, next);
    return i.update(buildPanel(client, i.guild, pageFor(key)));
  }
  if (kind === 'panel-age') {
    const current = Number(client.storage.get(gid, 'minAccountDays', 0)) || 0;
    const index = AGES.indexOf(current);
    const next = AGES[(index + 1) % AGES.length];
    await client.storage.set(gid, 'minAccountDays', next);
    return i.update(buildPanel(client, i.guild, 'welcome'));
  }
  if (kind === 'panel-filter') {
    if (!FILTERS.some(([id]) => id === key)) return i.reply({ content: 'Geçersiz filtre.', ephemeral: true });
    const config = automodState(client.storage.get(gid, 'automod', {}));
    config[key] = !config[key];
    await client.storage.set(gid, 'automod', config);
    return i.update(buildPanel(client, i.guild, 'automod'));
  }
  if (kind === 'panel-clear') {
    if (!['girisCikisKanal', 'logKanal', 'sesPanelKanal', 'autoRoleId', 'karantinaRol', 'oneriKanal', 'destekRol', 'linkKanal'].includes(key)) return i.reply({ content: 'Bu ayar temizlenemez.', ephemeral: true });
    await client.storage.set(gid, key, null);
    return i.update(buildPanel(client, i.guild, pageFor(key)));
  }
  if (kind === 'panel-safe-role-toggle') {
    const list = client.storage.get(gid, 'guvenliRoller', []);
    const id = i.values[0];
    const selected = await i.guild.roles.fetch(id).catch(() => null);
    if (!selected || selected.managed || selected.id === i.guild.id || selected.position >= i.guild.members.me.roles.highest.position) return i.reply({ content: 'Bu rol güvenli listeye eklenemez.', ephemeral: true });
    const next = list.includes(id) ? list.filter(item => item !== id) : [...new Set([...list, id])].slice(0, 8);
    await client.storage.set(gid, 'guvenliRoller', next);
    return i.update(buildPanel(client, i.guild, 'security-safe'));
  }
  if (kind === 'panel-safe-add' || kind === 'panel-safe-remove') {
    const list = client.storage.get(gid, 'guvenliKisiler', []);
    const id = i.values[0];
    const next = kind === 'panel-safe-add' ? [...new Set([...list, id])].slice(0, 15) : list.filter(item => item !== id);
    await client.storage.set(gid, 'guvenliKisiler', next);
    return i.update(buildPanel(client, i.guild, 'security-safe'));
  }
  if (kind === 'panel-backup' && key === 'restore') {
    const snaps = backup.listRestorable(gid);
    if (!snaps.length) return i.reply({ content: 'Bu sunucuya ait doğrulanmış bir yedek yok.', ephemeral: true });
    const menu = new StringSelectMenuBuilder().setCustomId('panel-backup-pick:' + gid).setPlaceholder('Geri yüklenecek yedeği seç').addOptions(snaps.map(snap => ({ value: snap.id, label: (snap.roles.length + ' rol, ' + snap.channels.length + ' kanal').slice(0, 100), description: (snap.id + ' • ' + new Date(snap.createdAt).toISOString().slice(0, 16)).slice(0, 100) })));
    return i.reply({ content: 'Yalnızca bütünlüğü doğrulanmış ve bu sunucuya ait yedekler listelenir. Seçmeden geri yükleme başlamaz.', components: [new ActionRowBuilder().addComponents(menu)], ephemeral: true });
  }
  if (kind === 'panel-backup' && key === 'create') {
    await i.deferUpdate();
    try {
      const snap = await backup.create(i.guild, { source: 'manual' });
      await i.followUp({ content: 'Yedek tamamlandı: ' + snap.roles.length + ' rol, ' + snap.channels.length + ' kanal. Kimlik: `' + snap.id + '`', ephemeral: true });
    } catch (error) { await i.followUp({ content: 'Yedek işlemi başarısız: ' + String(error.message || error).slice(0, 400), ephemeral: true }); }
    return i.editReply(buildPanel(client, i.guild, 'security'));
  }
  if (kind === 'panel-backup-pick') {
    const snap = backup.listRestorable(gid).find(item => item.id === i.values[0]);
    if (!snap) return i.reply({ content: 'Seçilen yedek doğrulanamadı.', ephemeral: true });
    const pending = await backup.issueConfirmation(gid, i.user.id, snap.id);
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-backup-confirm:' + gid + ':' + i.user.id + ':' + pending.token).setLabel('Bu yedeği geri yükle').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('panel-backup-cancel:' + gid + ':' + i.user.id).setLabel('Vazgeç').setStyle(ButtonStyle.Secondary));
    return i.update({ content: 'Yedek `' + snap.id + '` doğrulandı.\n' + snap.roles.length + ' rol, ' + snap.channels.length + ' kanal.\nÖzet: `' + snap.checksum.slice(0, 12) + '`\nOnay 5 dakika geçerlidir ve yalnızca sana aittir. Yanlış veya değiştirilmiş yedek uygulanmaz.', components: [row] });
  }
  if (kind === 'panel-backup-cancel') {
    if (key !== i.user.id) return i.reply({ content: 'Bu onay sana ait değil.', ephemeral: true });
    await client.storage.set(gid, 'pendingRestore', null);
    return i.update({ content: 'Geri yükleme iptal edildi.', components: [] });
  }
  if (kind === 'panel-backup-confirm') {
    const token = parts[3];
    if (key !== i.user.id) return i.reply({ content: 'Bu onay sana ait değil.', ephemeral: true });
    await i.update({ content: 'Yedek yeniden doğrulanıyor. Kurtarma başlatıldı.', components: [] });
    try {
      const report = await backup.restore(i.guild, { actorId: i.user.id, token });
      const errors = report.errors.length ? '\n' + report.errors.slice(0, 5).join('\n') : '';
      await i.followUp({ content: 'Geri yükleme tamamlandı. ' + (report.roles + report.updatedRoles) + ' rol, ' + (report.channels + report.updatedChannels) + ' kanal işlendi. Hata: ' + report.errors.length + errors, ephemeral: true });
    } catch (error) { await i.followUp({ content: 'Yedek işlemi başarısız: ' + String(error.message || error).slice(0, 400), ephemeral: true }); }
    return;
  }
  return i.reply({ content: 'Panel işlemi tanınmadı.', ephemeral: true });
}
module.exports = {
  data: new SlashCommandBuilder().setName('panel').setDescription('MARVEX sunucu yönetim merkezini açar').setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(i, client) {
    if (!i.guild) return reply(i, 'Yönetim paneli yalnızca sunucuda açılır.');
    if (!isAdmin(i)) return reply(i, 'Yönetim paneli yalnızca sunucu yöneticilerine açıktır.');
    return reply(i, buildPanel(client, i.guild, 'home'));
  },
  buildPanel, handle, isOwner, isAdmin
};
