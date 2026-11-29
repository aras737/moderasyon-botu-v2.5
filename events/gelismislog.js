/**
 * MARVEX — Gelişmiş sunucu log sistemi.
 * Ayarlar:
 *   logKanal : log embed'lerinin gönderileceği metin kanalı ID'si (/log komutu)
 *   sesLog   : true ise ses kanalı hareketleri de loglanır (varsayılan: kapalı)
 *
 * Kapsam: mesaj silme/düzenleme, ban ekleme/kaldırma, kanal oluşturma/silme/
 * düzenleme, rol oluşturma/silme/düzenleme, (isteğe bağlı) ses hareketleri.
 * Uygulayıcı bilgisi denetim kaydından (audit log) alınır.
 */
const { EmbedBuilder, AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const { ayarGetir } = require('../utils/db');
const { MARVEX_LOG } = require('../utils/embeds');

const AUDIT_MAX_AGE_MS = 15000;

module.exports = client => {
    async function getLogKanal(guild) {
        const kanalId = ayarGetir(guild.id, 'logKanal', null);
        if (!kanalId) return null;
        const kanal = await client.channels.fetch(kanalId).catch(() => null);
        if (!kanal?.isTextBased?.()) return null;
        const botMember = guild.members.me;
        if (botMember && !kanal.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages)) return null;
        return kanal;
    }

    async function uygulayiciBul(guild, tip, hedefId = null) {
        const logs = await guild.fetchAuditLogs({ limit: 5, type: tip }).catch(() => null);
        if (!logs) return null;
        const entry = logs.entries.find(item => {
            const age = Date.now() - Number(item?.createdTimestamp);
            return Number.isFinite(age) && age >= 0 && age <= AUDIT_MAX_AGE_MS &&
                (hedefId ? item?.target?.id === hedefId : true);
        });
        return entry?.executor?.tag ? `${entry.executor.tag} (\`${entry.executorId}\`)` : null;
    }

    async function gonder(guild, embed) {
        try {
            const kanal = await getLogKanal(guild);
            if (!kanal) return;
            await kanal.send({ embeds: [embed] });
        } catch (error) {
            console.error('[LOG] Embed gönderilemedi:', error.message);
        }
    }

    function temel(baslik, aciklama, renk = MARVEX_LOG) {
        return new EmbedBuilder()
            .setTitle(`MARVEX | ${baslik}`)
            .setDescription(aciklama)
            .setColor(renk)
            .setFooter({ text: 'MARVEX Güvenlik Sistemi' })
            .setTimestamp();
    }

    // --- Mesaj silme ---
    client.on('messageDelete', async message => {
        try {
            if (!message.guild || message.author?.bot) return;
            const embed = temel('🗑️ Mesaj Silindi',
                `**Kanal:** ${message.channel}\n` +
                `**Yazan:** ${message.author.tag} (\`${message.author.id}\`)\n` +
                `**İçerik:** ${message.content ? message.content.slice(0, 1000) : '(içerik alınamadı veya boş)'}`);
            await gonder(message.guild, embed);
        } catch (error) {
            console.error('[LOG] messageDelete işlenemedi:', error.message);
        }
    });

    // --- Mesaj düzenleme ---
    client.on('messageUpdate', async (eski, yeni) => {
        try {
            if (!eski.guild || yeni.author?.bot) return;
            if (eski.content === yeni.content) return;
            const embed = temel('✏️ Mesaj Düzenlendi',
                `**Kanal:** ${yeni.channel}\n` +
                `**Yazan:** ${yeni.author.tag} (\`${yeni.author.id}\`)\n` +
                `**Eski:** ${eski.content ? eski.content.slice(0, 500) : '(boş)'}\n` +
                `**Yeni:** ${yeni.content ? yeni.content.slice(0, 500) : '(boş)'}`);
            await gonder(yeni.guild, embed);
        } catch (error) {
            console.error('[LOG] messageUpdate işlenemedi:', error.message);
        }
    });

    // --- Ban ---
    client.on('guildBanAdd', async ban => {
        try {
            const yapan = await uygulayiciBul(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
            const embed = temel('🔨 Üye Yasaklandı',
                `** Yasaklanan:** ${ban.user.tag} (\`${ban.user.id}\`)\n` +
                `**Uygulayan:** ${yapan || 'Bilinmiyor'}\n` +
                `**Sebep:** ${ban.reason || 'Belirtilmemiş'}`, 0xda373c);
            await gonder(ban.guild, embed);
        } catch (error) {
            console.error('[LOG] guildBanAdd işlenemedi:', error.message);
        }
    });

    client.on('guildBanRemove', async ban => {
        try {
            const yapan = await uygulayiciBul(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
            const embed = temel('🔓 Yasak Kaldırıldı',
                `**Kullanıcı:** ${ban.user.tag} (\`${ban.user.id}\`)\n` +
                `**Kaldıran:** ${yapan || 'Bilinmiyor'}`, 0x2ecc71);
            await gonder(ban.guild, embed);
        } catch (error) {
            console.error('[LOG] guildBanRemove işlenemedi:', error.message);
        }
    });

    // --- Kanal olayları ---
    client.on('channelCreate', async channel => {
        try {
            if (!channel.guild) return;
            const yapan = await uygulayiciBul(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
            const embed = temel('📝 Kanal Oluşturuldu',
                `**Kanal:** #${channel.name} (\`${channel.id}\`)\n` +
                `**Tür:** ${channel.type}\n` +
                `**Oluşturan:** ${yapan || 'Bilinmiyor'}`);
            await gonder(channel.guild, embed);
        } catch (error) {
            console.error('[LOG] channelCreate işlenemedi:', error.message);
        }
    });

    client.on('channelDelete', async channel => {
        try {
            if (!channel.guild) return;
            const yapan = await uygulayiciBul(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
            const embed = temel('🗑️ Kanal Silindi',
                `**Kanal:** #${channel.name} (\`${channel.id}\`)\n` +
                `**Silen:** ${yapan || 'Bilinmiyor'}`, 0xda373c);
            await gonder(channel.guild, embed);
        } catch (error) {
            console.error('[LOG] channelDelete işlenemedi:', error.message);
        }
    });

    client.on('channelUpdate', async (eski, yeni) => {
        try {
            if (!yeni.guild) return;
            if (eski.name === yeni.name) return;
            const yapan = await uygulayiciBul(yeni.guild, AuditLogEvent.ChannelUpdate, yeni.id);
            const embed = temel('✏️ Kanal Düzenlendi',
                `**Kanal:** <#${yeni.id}>\n` +
                `**Eski ad:** #${eski.name}\n` +
                `**Yeni ad:** #${yeni.name}\n` +
                `**Değiştiren:** ${yapan || 'Bilinmiyor'}`);
            await gonder(yeni.guild, embed);
        } catch (error) {
            console.error('[LOG] channelUpdate işlenemedi:', error.message);
        }
    });

    // --- Rol olayları ---
    client.on('roleCreate', async role => {
        try {
            const yapan = await uygulayiciBul(role.guild, AuditLogEvent.RoleCreate, role.id);
            const embed = temel('🏷️ Rol Oluşturuldu',
                `**Rol:** @${role.name} (\`${role.id}\`)\n` +
                `**Oluşturan:** ${yapan || 'Bilinmiyor'}`);
            await gonder(role.guild, embed);
        } catch (error) {
            console.error('[LOG] roleCreate işlenemedi:', error.message);
        }
    });

    client.on('roleDelete', async role => {
        try {
            const yapan = await uygulayiciBul(role.guild, AuditLogEvent.RoleDelete, role.id);
            const embed = temel('🗑️ Rol Silindi',
                `**Rol:** @${role.name} (\`${role.id}\`)\n` +
                `**Silen:** ${yapan || 'Bilinmiyor'}`, 0xda373c);
            await gonder(role.guild, embed);
        } catch (error) {
            console.error('[LOG] roleDelete işlenemedi:', error.message);
        }
    });

    client.on('roleUpdate', async (eski, yeni) => {
        try {
            if (eski.name === yeni.name) return;
            const yapan = await uygulayiciBul(yeni.guild, AuditLogEvent.RoleUpdate, yeni.id);
            const embed = temel('✏️ Rol Düzenlendi',
                `**Rol:** <@&${yeni.id}>\n` +
                `**Eski ad:** @${eski.name}\n` +
                `**Yeni ad:** @${yeni.name}\n` +
                `**Değiştiren:** ${yapan || 'Bilinmiyor'}`);
            await gonder(yeni.guild, embed);
        } catch (error) {
            console.error('[LOG] roleUpdate işlenemedi:', error.message);
        }
    });

    // --- Ses hareketleri (isteğe bağlı) ---
    client.on('voiceStateUpdate', async (eski, yeni) => {
        try {
            if (ayarGetir(yeni.guild.id, 'sesLog', false) !== true) return;
            if (yeni.member?.user?.bot) return;

            const kullanici = yeni.member?.user?.tag || eski.member?.user?.tag || 'Bilinmiyor';
            let aciklama = null;

            if (!eski.channelId && yeni.channelId) {
                aciklama = `**${kullanici}** \`${yeni.channel.name}\` ses kanalına katıldı.`;
            } else if (eski.channelId && !yeni.channelId) {
                aciklama = `**${kullanici}** \`${eski.channel.name}\` ses kanalından ayrıldı.`;
            } else if (eski.channelId && yeni.channelId && eski.channelId !== yeni.channelId) {
                aciklama = `**${kullanici}** \`${eski.channel.name}\` kanalından \`${yeni.channel.name}\` kanalına taşındı.`;
            }

            if (!aciklama) return;
            await gonder(yeni.guild, temel('🔊 Ses Hareketi', aciklama));
        } catch (error) {
            console.error('[LOG] voiceStateUpdate işlenemedi:', error.message);
        }
    });
};
