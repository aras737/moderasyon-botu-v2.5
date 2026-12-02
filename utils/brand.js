'use strict';
const { EmbedBuilder, MessageFlags } = require('discord.js');
const COLORS = Object.freeze({ primary: 0x8795A8, success: 0x39B982, warning: 0xE6AD55, danger: 0xE45D68, info: 0x6EA9D8, dark: 0x202833, muted: 0x778394, accent: 0x58CDBB });
const EMOJIS = Object.freeze({ elner_tarih: '1505158205460844565', n_id: '1505158042738491464', taklit: '1505157853994815530', sil: '1505147967907037275', baarsz: '1505146967817326675', kuresel: '1505146647221374977', kagit: '1505146388596391977', yasaklandi: '1505146022588842095', cevrimdisi: '1505145553925832704', cevrimici: '1505145208046878730', koruma1: '1505143174190989352' });
const NAMES = Object.freeze(Object.keys(EMOJIS).reduce((out, key) => (out[key] = key, out), {}));
const MAP = [['🚨', 'yasaklandi'], ['🔨', 'yasaklandi'], ['⛔', 'yasaklandi'], ['🚫', 'yasaklandi'], ['❌', 'yasaklandi'], ['⚠️', 'baarsz'], ['⚠', 'baarsz'], ['🛡️', 'koruma1'], ['🛡', 'koruma1'], ['🔗', 'kuresel'], ['🌐', 'kuresel'], ['📡', 'kuresel'], ['📋', 'kagit'], ['📁', 'kagit'], ['📄', 'kagit'], ['ℹ️', 'kagit'], ['🗑️', 'sil'], ['👢', 'sil'], ['🔇', 'cevrimdisi'], ['🕒', 'elner_tarih'], ['⏱️', 'elner_tarih'], ['📅', 'elner_tarih'], ['👤', 'n_id'], ['👥', 'n_id'], ['🎭', 'taklit'], ['🎉', 'cevrimici'], ['🏆', 'elner_tarih'], ['🔒', 'koruma1'], ['🔓', 'koruma1'], ['💡', 'kagit'], ['🧹', 'sil'], ['🎟️', 'kagit'], ['🎫', 'n_id'], ['🔊', 'cevrimici'], ['🟢', 'cevrimici'], ['⚫', 'cevrimdisi'], ['📦', 'kagit'], ['♻️', 'taklit'], ['📊', 'kagit'], ['🤖', 'taklit'], ['💬', 'kagit'], ['⚙️', 'koruma1'], ['⚡', 'cevrimici'], ['🐢', 'elner_tarih'], ['🟡', 'baarsz'], ['🥇', 'elner_tarih'], ['🥈', 'kagit'], ['🥉', 'kagit'], ['👋', 'cevrimici'], ['👑', 'elner_tarih'], ['📥', 'cevrimici'], ['🚀', 'kuresel']];
function emoji(_client, key, fallback = '') {
  if (key === 'marvex' && process.env.MARVEX_EMOJI && /^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/.test(process.env.MARVEX_EMOJI)) return process.env.MARVEX_EMOJI;
  const id = EMOJIS[key];
  return id ? '<:' + NAMES[key] + ':' + id + '>' : fallback;
}
function replaceEmojiText(value, client) {
  let text = String(value ?? '');
  for (const [glyph, key] of MAP) text = text.split(glyph).join(emoji(client, key, glyph));
  return text;
}
function colorEmoji(color) {
  return color === COLORS.danger ? 'yasaklandi' : color === COLORS.warning ? 'baarsz' : color === COLORS.success ? 'cevrimici' : color === COLORS.info ? 'kuresel' : color === COLORS.dark ? 'koruma1' : 'kagit';
}
function embed(client, title, description, color = COLORS.primary) {
  const heading = String(title || 'İşlem bilgisi');
  return new EmbedBuilder().setColor(color).setTitle(heading.startsWith('<:') ? heading : emoji(client, colorEmoji(color), '') + ' ' + heading.trim()).setDescription(replaceEmojiText(description || 'İşlem hakkında ek bilgi bulunmuyor.', client)).setTimestamp();
}
function polish(client, input) {
  const list = Array.isArray(input) ? input : [input];
  return list.map(item => {
    if (!item) return item;
    const data = EmbedBuilder.from(item).toJSON();
    if (!data.color) data.color = COLORS.primary;
    if (!data.timestamp) data.timestamp = new Date().toISOString();
    if (data.title && !data.title.includes('<:')) data.title = emoji(client, colorEmoji(data.color), '') + ' ' + data.title;
    if (data.title) data.title = replaceEmojiText(data.title, client);
    if (data.description) data.description = replaceEmojiText(data.description, client);
    if (data.author?.name) data.author.name = replaceEmojiText(data.author.name, client);
    if (data.footer?.text) data.footer.text = replaceEmojiText(data.footer.text, client);
    if (data.fields) data.fields = data.fields.map(field => ({ ...field, name: replaceEmojiText(field.name, client), value: replaceEmojiText(field.value, client) }));
    return EmbedBuilder.from(data);
  });
}
async function reply(i, payload, ephemeral = true) {
  let body;
  if (typeof payload === 'string') body = { embeds: [embed(i.client, 'İşlem bilgisi', emoji(i.client, 'kagit', '') + ' ' + payload)] };
  else {
    body = { ...payload };
    if (typeof body.content === 'string' && !body.embeds) { body.embeds = [embed(i.client, 'İşlem bilgisi', body.content)]; delete body.content; }
    if (body.embeds) body.embeds = polish(i.client, body.embeds);
    if (typeof body.content === 'string') body.content = replaceEmojiText(body.content, i.client);
  }
  if (ephemeral && !i.deferred) body.flags = MessageFlags.Ephemeral;
  if (i.deferred) return i.editReply(body);
  if (i.replied) return i.followUp(body);
  return i.reply(body);
}
function safeText(value, max = 1000) { return String(value ?? '').replace(/\u0000/g, '').slice(0, max); }
module.exports = { COLORS, EMOJIS, emoji, embed, reply, safeText, polish, replaceEmojiText };
