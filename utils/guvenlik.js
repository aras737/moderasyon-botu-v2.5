/**
 * MARVEX — moderasyon yetki ve rol hiyerarşisi doğrulamaları.
 * Her cezalandırma komutu bu katmanı kullanır; hedef asla doğrulanmadan
 * işlem yapılmaz.
 */
const { PermissionFlagsBits } = require('discord.js');

/**
 * Slash komutundan hedef üyeyi güvenle çözer (cache'te yoksa API'den çeker).
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @returns {Promise<import('discord.js').GuildMember|null>}
 */
async function hedefUyeyiCoz(interaction) {
    const user = interaction.options.getUser('kullanici', true);
    if (!user) return null;

    if (user.id === interaction.client.user.id) return null;

    const member = interaction.options.getMember('kullanici');
    if (member) return member;

    return interaction.guild.members.fetch(user.id).catch(() => null);
}

/**
 * Cezalandırma öncesi tam yetki/hiyerarşi kontrolü.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('discord.js').GuildMember} hedef
 * @returns {Promise<{ok: boolean, hata?: string}>}
 */
async function cezaYetkiKontrol(interaction, hedef) {
    const guild = interaction.guild;
    const yetkili = interaction.member;
    const botMember = guild.members.me;

    if (!hedef) {
        return { ok: false, hata: 'Kullanıcı sunucuda bulunamadı.' };
    }
    if (hedef.id === interaction.user.id) {
        return { ok: false, hata: 'Kendine işlem uygulayamazsın.' };
    }
    if (hedef.id === guild.ownerId) {
        return { ok: false, hata: 'Sunucu sahibine işlem uygulanamaz.' };
    }
    if (hedef.user?.bot && hedef.id === botMember?.id) {
        return { ok: false, hata: "MARVEX'e işlem uygulanamaz." };
    }

    // Rol hiyerarşisi: yetkilinin en yüksek rolü hedefinkinden üstün olmalı.
    if (
        yetkili.roles &&
        interaction.user.id !== guild.ownerId &&
        yetkili.roles.highest.comparePositionTo(hedef.roles.highest) <= 0
    ) {
        return { ok: false, hata: 'Bu kullanıcının rolü seninkine eşit veya daha yüksek.' };
    }

    // Botun hiyerarşisi: bot rolü hedefinkinden üstün olmalı.
    if (botMember && botMember.roles.highest.comparePositionTo(hedef.roles.highest) <= 0) {
        return { ok: false, hata: "MARVEX'in rolü bu kullanıcının rolünden yüksek değil; Discord hiyerarşi kuralı engelliyor." };
    }

    return { ok: true };
}

/**
 * Onay butonlu kritik işlem için basit güvenlik: yetkili en az
 * ModerateMembers/KickMembers/BanMembers izinlerinden istenenene sahip mi?
 */
const IZINLER = {
    ban: PermissionFlagsBits.BanMembers,
    kick: PermissionFlagsBits.KickMembers,
    mute: PermissionFlagsBits.ModerateMembers,
    yonet: PermissionFlagsBits.ManageGuild,
    mesaj: PermissionFlagsBits.ManageMessages
};

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {keyof typeof IZINLER} izinAdi
 * @returns {boolean}
 */
function izinVar(interaction, izinAdi) {
    const izin = IZINLER[izinAdi];
    if (!izin) return false;
    return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) === true ||
        interaction.memberPermissions?.has(izin) === true;
}

module.exports = {
    hedefUyeyiCoz,
    cezaYetkiKontrol,
    izinVar,
    IZINLER
};
