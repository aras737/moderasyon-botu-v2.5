'use strict';
const {AuditLogEvent}=require('discord.js');
const windows=new Map(),triggered=new Set();
const protectedActions=new Set([AuditLogEvent.ChannelCreate,AuditLogEvent.ChannelDelete,AuditLogEvent.ChannelUpdate,AuditLogEvent.RoleCreate,AuditLogEvent.RoleDelete,AuditLogEvent.RoleUpdate,AuditLogEvent.MemberBanAdd,AuditLogEvent.MemberKick,AuditLogEvent.WebhookCreate,AuditLogEvent.WebhookDelete,AuditLogEvent.EmojiDelete,AuditLogEvent.StickerDelete,AuditLogEvent.MessageBulkDelete]);
async function notify(guild,client,text){const owner=await guild.fetchOwner().catch(()=>null);const recipients=new Set([owner?.user,process.env.BOT_OWNER_ID?await client.users.fetch(process.env.BOT_OWNER_ID).catch(()=>null):null].filter(Boolean));for(const u of recipients)await u.send(text).catch(()=>{});const id=client.storage.get(guild.id,'logKanal');if(id){const ch=await guild.channels.fetch(id).catch(()=>null);if(ch?.isTextBased())await ch.send({content:text,allowedMentions:{parse:[]}}).catch(()=>{});}}
async function audit(entry,guild,client){
 if(!client.storage.get(guild.id,'guardAktif',false)||!protectedActions.has(entry.action)||!entry.executorId)return;
 const ownerId=guild.ownerId,allow=client.storage.get(guild.id,'guvenliKisiler',[]);
 if(entry.executorId===ownerId||entry.executorId===process.env.BOT_OWNER_ID||allow.includes(entry.executorId))return;
 const now=Date.now(),key=guild.id+':'+entry.executorId;if(triggered.has(key))return;
 const list=(windows.get(key)||[]).filter(t=>now-t<1000);list.push(now);windows.set(key,list);if(list.length<5)return;
 windows.delete(key);triggered.add(key);
 const lock=client.storage.get(guild.id,'guardTriggered',[]);if(lock.includes(entry.executorId))return;
 await client.storage.set(guild.id,'guardTriggered',[...lock,entry.executorId]);
 const member=await guild.members.fetch(entry.executorId).catch(()=>null);let action='Üye bulunamadı; otomatik ceza uygulanmadı.';
 if(member&&member.id!==ownerId&&member.bannable){await member.ban({reason:'MARVEX Guard: 1 saniyede 5 korumalı işlem'}).then(()=>{action='Saldırgan yasaklandı.';}).catch(e=>{action='Yasaklama başarısız: '+e.message;});}
 await notify(guild,client,'🚨 MARVEX GUARD | '+guild.name+'\nŞüpheli: <@'+entry.executorId+'> ('+entry.executorId+')\nEşik: 1 saniyede 5 korumalı işlem\nSonuç: '+action+'\nSunucu kurtarma için /koruma geri-yukle komutunu kullan.');
}
module.exports={audit};
