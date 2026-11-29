'use strict';
const {EmbedBuilder,AuditLogEvent}=require('discord.js');
async function antiBot(member,client){
 if(!member.user.bot||!client.storage.get(member.guild.id,'antiBotAktif',false))return;
 const logs=await member.guild.fetchAuditLogs({type:AuditLogEvent.BotAdd,limit:5}).catch(()=>null);
 const entry=logs?.entries.find(e=>e.target?.id===member.id&&Date.now()-e.createdTimestamp<15000);
 if(!entry?.executorId)return;
 const safe=client.storage.get(member.guild.id,'guvenliBotlar',[]);
 if(entry.executorId===member.guild.ownerId||entry.executorId===process.env.BOT_OWNER_ID||safe.includes(member.id)||safe.includes(entry.executorId))return;
 if(member.kickable)await member.kick('MARVEX Anti-Bot: Yetkisiz bot ekleme').catch(()=>{});
 const owner=await member.guild.fetchOwner().catch(()=>null);
 const text='🚨 MARVEX Anti-Bot\nSunucu: '+member.guild.name+'\nEklenen bot: '+member.user.tag+' ('+member.id+')\nEkleyen: <@'+entry.executorId+'>\nBot, güvenlik ayarı nedeniyle çıkarıldı. Güvenilir bot listesine almak için /datastore kullan.';
 if(owner)await owner.send(text).catch(()=>{});
 if(process.env.BOT_OWNER_ID){const u=await client.users.fetch(process.env.BOT_OWNER_ID).catch(()=>null);if(u)await u.send(text).catch(()=>{});}
}
async function send(guild,client,kind,user){const id=client.storage.get(guild.id,'girisCikisKanal');if(!id)return;const ch=await guild.channels.fetch(id).catch(()=>null);if(!ch?.isTextBased())return;const embed=new EmbedBuilder().setColor(0xAEB7C2).setTitle(kind==='join'?'Üye katıldı':'Üye ayrıldı').setDescription(user.tag+' ('+user.id+')').setThumbnail(user.displayAvatarURL({size:128})).setTimestamp();await ch.send({embeds:[embed]}).catch(console.error);}
module.exports={join:async(m,c)=>{await antiBot(m,c);await send(m.guild,c,'join',m.user);},leave:(m,c)=>send(m.guild,c,'leave',m.user)};
