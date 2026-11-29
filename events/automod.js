'use strict';
const {PermissionFlagsBits}=require('discord.js');
const buckets=new Map();
const INVITE=/discord(?:app)?\.com\/invite\/[a-z0-9-]+|discord\.gg\/[a-z0-9-]+/i;
const URL=/https?:\/\/\S+/i;
async function handle(message,client){
 if(!message.guild||message.author.bot||!message.member)return;
 const config=client.storage.get(message.guild.id,'automod',{});
 if(!Object.values(config).some(Boolean))return;
 if(message.member.permissions.has(PermissionFlagsBits.ManageMessages)||message.member.permissions.has(PermissionFlagsBits.Administrator))return;
 const content=message.content||'';let reason=null;
 if(config.invite&&INVITE.test(content))reason='Discord sunucu daveti';
 else if(config.link&&URL.test(content))reason='İzinsiz bağlantı';
 else if(config.caps&&content.length>=12){const letters=content.replace(/[^\p{L}]/gu,'');if(letters.length>=10&&letters.replace(/[^\p{Lu}]/gu,'').length/letters.length>=0.8)reason='Aşırı büyük harf kullanımı';}
 if(config.spam){const key=message.guild.id+':'+message.author.id,now=Date.now(),recent=(buckets.get(key)||[]).filter(row=>now-row.time<7000);recent.push({time:now,content});buckets.set(key,recent);if(recent.length>=6||recent.filter(row=>row.content===content).length>=3)reason='Mesaj spamı';}
 if(!reason)return;
 await message.delete().catch(()=>{});
 const warning=await message.channel.send({content:'⚠️ <@'+message.author.id+'> Mesajın otomatik moderasyon tarafından kaldırıldı. Sebep: **'+reason+'**',allowedMentions:{users:[message.author.id]}}).catch(()=>null);
 if(warning)setTimeout(()=>warning.delete().catch(()=>{}),5000);
 const logId=client.storage.get(message.guild.id,'logKanal'),channel=logId?await message.guild.channels.fetch(logId).catch(()=>null):null;
 if(channel?.isTextBased())await channel.send({content:'🛡️ **AutoMod** • '+message.author.tag+' • '+reason+' • '+message.channel,allowedMentions:{parse:[]}}).catch(()=>{});
}
module.exports={handle};
