'use strict';
const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { COLORS, emoji } = require('../utils/brand');

const windows = new Map();
const actionCooldowns = new Map();
const WINDOW_MS = 8000;
const SPAM_LIMIT = 5;
const DUPLICATE_LIMIT = 3;
const ACTION_COOLDOWN_MS = 30000;
const TLDS = new Set('com net org gg io xyz ru tk ml ga cf app dev me co us uk de fr tr info biz cc ly gl link gift shop site online store pro live fun top click pw su to in it es nl be pl br tv ai sh im vc ws nu cx la ph pe id kr jp cn au ca eu se no fi dk cz sk hu ro bg ua ir sa ae il gr pt at ch ie nz mx ar cl za ng zip mov cam'.split(' '));
const HOMO = { 'а':'a','е':'e','о':'o','р':'p','с':'c','у':'y','х':'x','і':'i','ѕ':'s','ɡ':'g','ᴅ':'d','ｌ':'l','０':'0','１':'1','２':'2','３':'3','４':'4','５':'5','６':'6','７':'7','８':'8','９':'9' };

function flags(config = {}) {
  return {
    link: config.link !== false,
    invite: config.invite !== false,
    caps: config.caps === true,
    mention: config.mention !== false,
    flood: config.flood !== false,
    scam: config.scam !== false
  };
}
function normalizeForLinkScan(value) {
  let text = String(value || '').normalize('NFKC').toLowerCase();
  text = [...text].map(char => HOMO[char] || char).join('');
  text = text.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u180E]/g, '');
  text = text.replace(/\[(?:\.|dot)\]|\((?:\.|dot)\)|\{(?:\.|dot)\}|｢\.｣/gi, '.');
  text = text.replace(/\s*(?:dot|nokta)\s*/gi, '.');
  text = text.replace(/\s*([.:/@])\s*/g, '$1');
  text = text.replace(/h\s*t\s*t\s*p\s*s?/g, match => match.replace(/\s/g, ''));
  text = text.replace(/hxxps?/g, match => match.startsWith('hxxps') ? 'https' : 'http');
  return text;
}
function hasInvite(text) {
  const compact = text.replace(/\s+/g, '');
  return /discord(?:app)?\.com\/invite\/[a-z0-9-]+|discord\.gg\/[a-z0-9-]+|dsc\.gg\/[a-z0-9-]+|invite\.gg\/[a-z0-9-]+/i.test(compact);
}
function hasLink(text) {
  if (/(?:https?|ftp):\/\/[^\s<]+/i.test(text) || /(?:^|[\s(<])www\.[^\s<]+/i.test(text)) return true;
  if (/(?:^|[\s(<])(?:\d{1,3}\.){3}\d{1,3}(?::\d{2,5})?(?:[/?#][^\s<]*)?/i.test(text)) return true;
  if (/(?:^|[\s(<])xn--[a-z0-9-]{1,59}\.[a-z]{2,}/i.test(text)) return true;
  const match = text.match(/(?:^|[\s(<])((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,}))(?::\d{2,5})?(?:[/?#][^\s<]*)?/i);
  return Boolean(match && TLDS.has(match[2].toLowerCase()));
}
function classifyContent(content, config = {}) {
  const cfg = flags(config);
  const text = String(content || '');
  const normalized = normalizeForLinkScan(text);
  if (cfg.scam && /[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,}/.test(text)) return 'Zararlı içerik';
  if (cfg.invite && hasInvite(normalized)) return 'Discord sunucu daveti';
  if (cfg.link && hasLink(normalized)) return 'İzinsiz bağlantı';
  if (cfg.scam && /(free\s*nitro|discord\s*gift|steam\s*gift|nitro\s*gen)/i.test(normalized) && (hasInvite(normalized) || hasLink(normalized))) return 'Zararlı içerik';
  if (cfg.mention) {
    if (/@(everyone|here)\b/i.test(text)) return 'Toplu etiket';
    const users = text.match(/<@!?\d{15,22}>/g) || [];
    const roles = text.match(/<@&\d{15,22}>/g) || [];
    if (users.length >= 5 || roles.length >= 3) return 'Etiket spamı';
  }
  if (cfg.flood) {
    if ((text.match(/\n/g) || []).length >= 12) return 'Mesaj floodu';
    if (/(.)\1{19}/s.test(text)) return 'Mesaj floodu';
  }
  if (cfg.caps && text.length >= 12) {
    const letters = text.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 10 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length >= 0.8) return 'Aşırı büyük harf kullanımı';
  }
  return null;
}
function evaluateSpam(previous, now, content) {
  const sliced = String(content || '').slice(0, 500);
  const rows = previous.filter(row => now - row.time < WINDOW_MS);
  rows.push({ time: now, content: sliced });
  const duplicates = rows.filter(row => row.content === sliced).length;
  return { rows, triggered: rows.length >= SPAM_LIMIT || duplicates >= DUPLICATE_LIMIT, count: rows.length, duplicateCount: duplicates };
}
function prune(now) {
  if (windows.size > 12000) for (const [key, rows] of windows) if (!rows.length || now - rows[rows.length - 1].time > WINDOW_MS * 3) windows.delete(key);
  if (actionCooldowns.size > 12000) for (const [key, until] of actionCooldowns) if (until <= now) actionCooldowns.delete(key);
}
function redact(value) {
  return String(value || '').replace(/[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,}/g, '[gizli-jeton]');
}
async function logAction(message, client, reason, timedOut) {
  const id = client.storage.get(message.guild.id, 'logKanal');
  const channel = id ? await message.guild.channels.fetch(id).catch(() => null) : null;
  const me = message.guild.members.me;
  if (!channel?.isTextBased() || !channel.permissionsFor(me)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return;
  const e = new EmbedBuilder().setColor(reason === 'Mesaj spamı' ? COLORS.danger : COLORS.warning).setAuthor({ name: 'MARVEX / AUTOMOD', iconURL: client.user.displayAvatarURL() }).setTitle(emoji(client, reason === 'İzinsiz bağlantı' || reason === 'Discord sunucu daveti' ? 'kuresel' : reason === 'Mesaj spamı' || reason === 'Mesaj floodu' ? 'sil' : 'koruma1', '') + ' Mesaj denetimi').setDescription('**Üye:** ' + message.author.tag + ' (`' + message.author.id + '`)\n**Kanal:** ' + message.channel + '\n**Tespit:** ' + reason + '\n**Mesaj:** ' + redact(message.content || '[içerik yok]').slice(0, 700) + '\n**İşlem:** Mesaj silindi' + (timedOut ? ' ve 1 dakika zaman aşımı uygulandı.' : '.')).setFooter({ text: message.guild.name + ' • MARVEX güvenlik kaydı' }).setTimestamp();
  await channel.send({ embeds: [e], allowedMentions: { parse: [] } }).catch(() => {});
}
async function handle(message, client) {
  if (!message.guild || message.author.bot || !message.member || !message.content) return;
  const config = { ...(client.storage.get(message.guild.id, 'automod', {}) || {}) };
  if (message.channel.id && message.channel.id === client.storage.get(message.guild.id, 'linkKanal')) config.link = false;
  if (message.member.permissions.has(PermissionFlagsBits.ManageMessages) || message.member.permissions.has(PermissionFlagsBits.Administrator)) return;
  const now = Date.now();
  const key = message.guild.id + ':' + message.author.id;
  const spam = config.spam ? evaluateSpam(windows.get(key) || [], now, message.content) : { rows: [], triggered: false };
  if (config.spam) windows.set(key, spam.rows);
  prune(now);
  const reason = classifyContent(message.content, config) || (spam.triggered ? 'Mesaj spamı' : null);
  if (!reason) return;
  const me = message.guild.members.me;
  if (!me || !message.channel.permissionsFor(me)?.has(PermissionFlagsBits.ManageMessages)) {
    console.warn('[MARVEX AutoMod] ManageMessages eksik:', message.guild.id, message.channel.id);
    return;
  }
  try { await message.delete(); }
  catch (error) { console.warn('[MARVEX AutoMod] Mesaj silinemedi:', message.guild.id, message.id, error.message); return; }
  let timedOut = false;
  const cooldown = actionCooldowns.get(key) || 0;
  if (reason === 'Mesaj spamı' && cooldown <= now && message.member.moderatable && me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
    try { await message.member.timeout(60000, 'MARVEX AutoMod: tekrarlanan mesaj spamı'); timedOut = true; actionCooldowns.set(key, now + ACTION_COOLDOWN_MS); }
    catch (error) { console.warn('[MARVEX AutoMod] Zaman aşımı uygulanamadı:', error.message); }
  }
  const warning = await message.channel.send({ embeds: [new EmbedBuilder().setColor(COLORS.warning).setDescription(emoji(client, 'baarsz', '') + ' <@' + message.author.id + '> mesajın otomatik moderasyon tarafından kaldırıldı.\n**Sebep:** ' + reason + (timedOut ? '\n**Ek işlem:** 1 dakika zaman aşımı.' : '')).setFooter({ text: 'MARVEX • Otomatik mesaj denetimi' })], allowedMentions: { users: [message.author.id] } }).catch(() => null);
  if (warning) setTimeout(() => warning.delete().catch(() => {}), 7000);
  await logAction(message, client, reason, timedOut);
}
module.exports = { handle, classifyContent, evaluateSpam, normalizeForLinkScan, WINDOW_MS, SPAM_LIMIT, DUPLICATE_LIMIT };
