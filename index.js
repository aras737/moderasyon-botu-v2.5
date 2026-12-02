'use strict';
require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits, REST, Routes, MessageFlags } = require('discord.js');
const express = require('express');
const storage = require('./services/storage');
const { embed, COLORS } = require('./utils/brand');

if (!process.env.TOKEN) { console.error('[MARVEX] TOKEN ortam değişkeni eksik.'); process.exit(1); }
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildModeration, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates] });
client.commands = new Collection();
client.storage = storage;
const payload = [];
for (const file of fs.readdirSync(path.join(__dirname, 'commands')).filter(name => name.endsWith('.js')).sort()) {
  const command = require(path.join(__dirname, 'commands', file));
  if (!command.data || typeof command.execute !== 'function') throw new Error('Geçersiz komut modülü: ' + file);
  const data = command.data.toJSON();
  data.dm_permission = false;
  if (client.commands.has(data.name)) throw new Error('Tekrarlanan komut: ' + data.name);
  client.commands.set(data.name, command);
  payload.push(data);
}
const app = express();
app.disable('x-powered-by');
app.get('/', (_req, res) => res.status(200).type('text/plain').send('MARVEX online'));
app.get('/health', (_req, res) => {
  const persistence = storage.getPersistence();
  res.status(client.isReady() ? 200 : 503).json({ ok: client.isReady(), discord: client.isReady() ? 'ready' : 'connecting', commands: client.commands.size, uptime: Math.floor(process.uptime()), storage: persistence });
});
const server = app.listen(Number(process.env.PORT) || 3000, '0.0.0.0');
async function fail(i, message) {
  if (!i.isRepliable()) return;
  try {
    const body = { embeds: [embed(client, 'İşlem tamamlanamadı', message, COLORS.danger)] };
    if (i.deferred) await i.editReply(body);
    else if (i.replied) await i.followUp({ ...body, flags: MessageFlags.Ephemeral });
    else await i.reply({ ...body, flags: MessageFlags.Ephemeral });
  } catch (error) { console.error('[MARVEX] Yanıt gönderilemedi:', error.message); }
}
client.once('clientReady', async () => {
  console.log('[MARVEX] ' + client.user.tag + ' bağlandı. ' + payload.length + ' komut bulundu.');
  try {
    await new REST({ version: '10' }).setToken(process.env.TOKEN).put(Routes.applicationCommands(client.application.id), { body: payload });
    console.log('[MARVEX] Slash komutları Discord API üzerinde güncellendi.');
  } catch (error) { console.error('[MARVEX] Komut kaydı başarısız:', error); }
  const backup = require('./services/sunucuYedek');
  const timer = setInterval(() => {
    for (const guild of client.guilds.cache.values()) {
      if (!client.storage.get(guild.id, 'guardAktif', false)) continue;
      backup.create(guild, { source: 'auto' }).catch(error => console.error('[MARVEX] Otomatik yedek başarısız:', guild.id, error.message));
    }
  }, 15 * 60 * 1000);
  timer.unref();
  const giveawayTimer = setInterval(() => require('./events/giveaway').sweep(client).catch(error => console.error('[MARVEX] Çekiliş zamanlayıcısı:', error)), 30000);
  giveawayTimer.unref();
});
client.on('interactionCreate', async i => {
  if (!i.guild) return fail(i, 'MARVEX komutları yalnızca sunucu içinde kullanılabilir.');
  if (i.isButton() || i.isStringSelectMenu() || i.isChannelSelectMenu() || i.isRoleSelectMenu() || i.isUserSelectMenu() || i.isModalSubmit()) {
    try { return await require('./events/buttons')(i, client); }
    catch (error) { console.error('[MARVEX] Etkileşim:', error); return fail(i, 'İşlem tamamlanamadı. Yetki ve kanal ayarlarını kontrol et.'); }
  }
  if (!i.isChatInputCommand()) return;
  const command = client.commands.get(i.commandName);
  if (!command) return fail(i, 'Komut bulunamadı. /yardim komutunu kullan.');
  try { await command.execute(i, client); }
  catch (error) { console.error('[MARVEX] /' + i.commandName + ' başarısız:', error); return fail(i, 'Komut çalışırken hata oluştu. Hata kaydedildi; daha sonra tekrar dene.'); }
});
client.on('messageCreate', message => {
  require('./events/automod').handle(message, client).catch(error => console.error('[MARVEX] AutoMod:', error));
  require('./events/xp').handle(message, client).catch(error => console.error('[MARVEX] XP:', error));
});
client.on('guildMemberAdd', member => require('./events/member').join(member, client).catch(error => console.error('[MARVEX] Üye katılımı:', error)));
client.on('guildMemberRemove', member => require('./events/member').leave(member, client).catch(error => console.error('[MARVEX] Üye ayrılışı:', error)));
client.on('voiceStateUpdate', (oldState, newState) => require('./events/voice').update(oldState, newState, client).catch(error => console.error('[MARVEX] Ses sistemi:', error)));
client.on('guildAuditLogEntryCreate', (entry, guild) => require('./events/guard').audit(entry, guild, client).catch(error => console.error('[MARVEX] Guard:', error)));
client.on('guildBanAdd', ban => require('./events/logs').ban(ban, client).catch(error => console.error('[MARVEX] Log:', error.message)));
client.on('guildMemberUpdate', (oldMember, newMember) => require('./events/logs').member(oldMember, newMember, client).catch(error => console.error('[MARVEX] Log:', error.message)));
client.on('messageDelete', message => require('./events/logs').message(message, client).catch(error => console.error('[MARVEX] Log:', error.message)));
client.on('channelCreate', channel => require('./events/logs').channel(channel, client, 'Kanal oluşturuldu').catch(error => console.error('[MARVEX] Log:', error.message)));
client.on('channelDelete', channel => require('./events/logs').channel(channel, client, 'Kanal silindi').catch(error => console.error('[MARVEX] Log:', error.message)));
client.on('guildCreate', guild => { console.log('[MARVEX] Yeni sunucu:', guild.name, guild.id); require('./events/member').guildJoin(guild, client).catch(error => console.error('[MARVEX] Kurulum DM’i:', error)); });
client.on('error', error => console.error('[MARVEX] Discord istemcisi:', error));
process.on('unhandledRejection', error => console.error('[MARVEX] Yakalanmamış Promise:', error));
let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log('[MARVEX] Kapanıyor:', signal);
  try { await storage.close(); }
  catch (error) { console.error('[MARVEX] Veri kaydı başarısız:', error); }
  server.close(() => { client.destroy(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
storage.init().then(persistence => {
  console.log('[MARVEX] Depolama: ' + persistence.backend + ', kalıcı: ' + persistence.durable);
  return client.login(process.env.TOKEN);
}).catch(error => { console.error('[MARVEX] Discord giriş hatası:', error); process.exit(1); });
