'use strict';
require('dotenv').config();
const fs=require('node:fs'),path=require('node:path');
const {Client,Collection,GatewayIntentBits,REST,Routes,MessageFlags}=require('discord.js');
const express=require('express');const storage=require('./services/storage');
if(!process.env.TOKEN){console.error('[MARVEX] .env içinde TOKEN eksik.');process.exit(1);}
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildModeration,GatewayIntentBits.GuildMessages,GatewayIntentBits.GuildVoiceStates]});
client.commands=new Collection();client.storage=storage;const payload=[];
for(const f of fs.readdirSync(path.join(__dirname,'commands')).filter(x=>x.endsWith('.js')).sort()){
 const c=require(path.join(__dirname,'commands',f));if(!c.data||typeof c.execute!=='function')throw Error('Geçersiz komut: '+f);
 const d=c.data.toJSON();if(client.commands.has(d.name))throw Error('Tekrarlanan komut: '+d.name);client.commands.set(d.name,c);payload.push(d);
}
const app=express();app.disable('x-powered-by');app.get('/',(_q,s)=>s.status(200).send('MARVEX online'));
app.get('/health',(_q,s)=>s.json({ok:true,discord:client.isReady()?'ready':'connecting',commands:client.commands.size,uptime:Math.floor(process.uptime())}));
const server=app.listen(Number(process.env.PORT)||3000,'0.0.0.0');
client.once('clientReady',async()=>{console.log('[MARVEX] '+client.user.tag+' bağlandı.');try{await new REST({version:'10'}).setToken(process.env.TOKEN).put(Routes.applicationCommands(client.application.id),{body:payload});console.log('[MARVEX] '+payload.length+' slash komutu kaydedildi.');}catch(e){console.error('[MARVEX] Komut kaydı hatası:',e);}const backup=require('./services/sunucuYedek');setInterval(async()=>{for(const guild of client.guilds.cache.values()){if(client.storage.get(guild.id,'guardAktif',false)){try{await backup.create(guild);}catch(err){console.error('[MARVEX] Otomatik yedek hatası:',guild.id,err);}}}},60000).unref();});
async function fail(i,msg){if(!i.isRepliable())return;try{const p={content:msg,flags:MessageFlags.Ephemeral};if(i.deferred||i.replied)await i.followUp(p);else await i.reply(p);}catch(e){console.error('Yanıt hatası:',e);}}
client.on('interactionCreate',async i=>{if(i.isButton()){const h=require('./events/buttons');return h(i,client).catch(e=>{console.error(e);fail(i,'İşlem tamamlanamadı.');});}if(!i.isChatInputCommand())return;const c=client.commands.get(i.commandName);if(!c)return fail(i,'Komut bulunamadı.');try{await c.execute(i,client);}catch(e){console.error('[MARVEX] /'+i.commandName,e);await fail(i,'İşlem sırasında hata oluştu; ayrıntı kaydedildi.');}});
client.on('guildMemberAdd',m=>require('./events/member').join(m,client).catch(console.error));
client.on('guildMemberRemove',m=>require('./events/member').leave(m,client).catch(console.error));
client.on('voiceStateUpdate',(a,b)=>require('./events/voice').update(a,b,client).catch(console.error));
client.on('guildAuditLogEntryCreate',(entry,guild)=>require('./events/guard').audit(entry,guild,client).catch(console.error));\nclient.on('guildBanAdd',ban=>require('./events/logs').ban(ban,client));\nclient.on('guildMemberUpdate',(oldM,newM)=>require('./events/logs').member(oldM,newM,client));\nclient.on('messageDelete',message=>require('./events/logs').message(message,client));\nclient.on('channelCreate',channel=>require('./events/logs').channel(channel,client,'Kanal oluşturuldu'));\nclient.on('channelDelete',channel=>require('./events/logs').channel(channel,client,'Kanal silindi'));
client.on('guildCreate',g=>console.log('[MARVEX] Sunucuya eklendi:',g.name));
client.on('error',e=>console.error('[Discord]',e));process.on('unhandledRejection',e=>console.error('[MARVEX] Promise:',e));
let closing=false;async function shutdown(sig){if(closing)return;closing=true;console.log('[MARVEX] Kapanıyor:',sig);try{await storage.flush();}catch(e){console.error(e);}server.close(()=>{client.destroy();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();}
process.once('SIGINT',()=>shutdown('SIGINT'));process.once('SIGTERM',()=>shutdown('SIGTERM'));
client.login(process.env.TOKEN).catch(e=>{console.error('[MARVEX] Giriş başarısız:',e);process.exit(1);});
