'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const backup = require('../services/sunucuYedek');
const { COLORS, emoji, reply } = require('../utils/brand');
const { ACTION_RULES } = require('../events/guard');
const { RAID_LIMIT, RAID_WINDOW_MS } = require('../events/member');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('koruma')
    .setDescription('MARVEX Guard güvenlik merkezini yönetir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(s => s.setName('ac').setDescription('Anti-Nuke ve Anti-Raid izlemeyi etkinleştirir'))
    .addSubcommand(s => s.setName('kapat').setDescription('Guard izlemeyi kapatır'))
    .addSubcommand(s => s.setName('durum').setDescription('Koruma durumunu ve eşikleri gösterir'))
    .addSubcommand(s => s.setName('yedek-al').setDescription('Sunucu yapısının yedeğini alır'))
    .addSubcommand(s => s.setName('geri-yukle').setDescription('Son yedekteki eksik rolleri ve kanalları geri kurar'))
    .addSubcommand(s => s.setName('guvenli-ekle').setDescription('Bir yetkiliyi Guard güvenli listesine ekler').addUserOption(o => o.setName('uye').setDescription('Güvenilir kullanıcı').setRequired(true)))
    .addSubcommand(s => s.setName('guvenli-sil').setDescription('Bir yetkiliyi Guard güvenli listesinden çıkarır').addUserOption(o => o.setName('uye').setDescription('Listeden çıkarılacak kullanıcı').setRequired(true))),

  async execute(i) {
    const sub = i.options.getSubcommand();
    const storage = i.client.storage;

    if (sub === 'ac') {
      await i.deferReply({ ephemeral: true });
      const snapshot = await backup.create(i.guild);
      await storage.set(i.guildId, 'guardAktif', true);
      const e = new EmbedBuilder()
        .setColor(COLORS.success)
        .setTitle(emoji(i.client, 'koruma1', '🛡️') + ' MARVEX GUARD AKTİF')
        .setDescription('Guard izleme etkinleştirildi. İlk güvenli yedek alındı.')
        .addFields(
          { name: '📁 Yedek', value: snapshot.roles.length + ' rol • ' + snapshot.channels.length + ' kanal', inline: true },
          { name: '🛡️ Anti-Nuke', value: ACTION_RULES.size + ' işlem türü için ayrı eşik takibi', inline: true },
          { name: '🚨 Anti-Raid', value: RAID_LIMIT + ' katılım / ' + (RAID_WINDOW_MS / 1000) + ' saniyede yönetici uyarısı', inline: true }
        )
        .setFooter({ text: 'MARVEX • Güvenlik Merkezi' })
        .setTimestamp();
      return i.editReply({ embeds: [e] });
    }

    if (sub === 'kapat') {
      await storage.set(i.guildId, 'guardAktif', false);
      return reply(i, {
        embeds: [new EmbedBuilder().setColor(COLORS.warning).setTitle('🔕 GUARD DEVRE DIŞI').setDescription('Anti-Nuke ve Anti-Raid izleme kapatıldı.').setFooter({ text: 'MARVEX • Güvenlik Merkezi' }).setTimestamp()]
      });
    }

    if (sub === 'durum') {
      const active = storage.get(i.guildId, 'guardAktif', false);
      const safe = storage.get(i.guildId, 'guvenliKisiler', []);
      const thresholds = [...ACTION_RULES.values()].map(rule => '• ' + rule.label + ': **' + rule.limit + ' / ' + (rule.windowMs / 1000) + ' sn**').join('\n');
      const e = new EmbedBuilder()
        .setColor(active ? COLORS.success : COLORS.danger)
        .setAuthor({ name: 'MARVEX • Güvenlik Merkezi', iconURL: i.client.user.displayAvatarURL() })
        .setTitle(emoji(i.client, 'koruma1', '🛡️') + ' Guard Durumu')
        .addFields(
          { name: 'Genel durum', value: active ? '🟢 Aktif' : '🔴 Kapalı', inline: true },
          { name: 'Güvenli kullanıcı', value: String(Array.isArray(safe) ? safe.length : 0), inline: true },
          { name: 'Anti-Raid', value: active ? RAID_LIMIT + ' giriş / ' + (RAID_WINDOW_MS / 1000) + ' sn • yönetici uyarısı' : 'Kapalı', inline: true },
          { name: 'Anti-Nuke eşikleri', value: thresholds.slice(0, 1024) },
          { name: 'Kurtarma sınırı', value: 'Yalnızca kayıtlı yedekte bulunan ve Discord API ile yeniden oluşturulabilen rol/kanallar geri kurulabilir.' }
        )
        .setFooter({ text: 'MARVEX • Guard' })
        .setTimestamp();
      return reply(i, { embeds: [e] });
    }

    if (sub === 'yedek-al') {
      await i.deferReply({ ephemeral: true });
      const snapshot = await backup.create(i.guild);
      const e = new EmbedBuilder().setColor(COLORS.success).setTitle('📦 Sunucu yedeği tamamlandı')
        .setDescription('Sunucu yapısının yedeği kaydedildi.')
        .addFields({ name: 'Roller', value: String(snapshot.roles.length), inline: true }, { name: 'Kanallar', value: String(snapshot.channels.length), inline: true })
        .setTimestamp();
      return i.editReply({ embeds: [e] });
    }

    if (sub === 'geri-yukle') {
      await i.deferReply({ ephemeral: true });
      const result = await backup.restore(i.guild);
      const e = new EmbedBuilder().setColor(result.errors.length ? COLORS.warning : COLORS.success)
        .setTitle('♻️ Yedek geri yükleme raporu')
        .setDescription('Geri yükleme işlemi tamamlandı.')
        .addFields(
          { name: 'Rol', value: String(result.roles), inline: true },
          { name: 'Kanal', value: String(result.channels), inline: true },
          { name: 'Hata', value: String(result.errors.length), inline: true }
        );
      if (result.errors.length) e.addFields({ name: 'İlk hatalar', value: result.errors.slice(0, 5).join('\n').slice(0, 1000) });
      return i.editReply({ embeds: [e] });
    }

    const user = i.options.getUser('uye', true);
    const list = storage.get(i.guildId, 'guvenliKisiler', []);
    if (sub === 'guvenli-ekle') {
      if (!list.includes(user.id)) list.push(user.id);
      await storage.set(i.guildId, 'guvenliKisiler', list);
      return reply(i, { embeds: [new EmbedBuilder().setColor(COLORS.success).setTitle('✅ Güvenli liste güncellendi').setDescription(user.tag + ' artık Guard tarafından güvenilir kabul edilecek.').setTimestamp()] });
    }
    await storage.set(i.guildId, 'guvenliKisiler', list.filter(id => id !== user.id));
    return reply(i, { embeds: [new EmbedBuilder().setColor(COLORS.warning).setTitle('🗑️ Güvenli listeden çıkarıldı').setDescription(user.tag + ' güvenli listeden çıkarıldı.').setTimestamp()] });
  }
};
