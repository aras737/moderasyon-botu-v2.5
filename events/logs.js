'use strict';
const {EmbedBuilder}=require('discord.js');
const {COLORS,emoji,polish}=require('../utils/brand');
async function emit(guild,client,title,description,kind='info'){const id=client.storage.get(guild.id,'logKanal');if(!id)return;const ch=await guild.channels.fetch(id).catch(()=>null);if(!ch?.isTextBased())return;const icon=kind==='danger'?emoji(client,'yasaklandi','🚨'):kind==='success'?emoji(client,'cevrimici','🟢'):emoji(client,'koruma1','◆');const e=new EmbedBuilder().setColor(kind==='danger'?COLORS.danger:kind==='success'?COLORS.success:COLORS.primary).setAuthor({name:'MARVEX • Denetim kaydı',iconURL:client.user.displayAvatarURL()}).setTitle(icon+' '+title).setDescription((description||'Detay yok.').slice(0,4000)).setFooter({text:guild.name+' • MARVEX Log Sistemi'}).setTimestamp();await ch.send({embeds:polish(client,[e]),allowedMentions:{parse:[]}}).catch(error=>console.error('[MARVEX LOG]',error));}
module.exports={
 ban:(ban,client)=>emit(ban.guild,client,'Üye yasaklandı',ban.user.tag+'\n`'+ban.user.id+'`','danger'),
 member:(oldM,newM,client)=>{if(oldM.communicationDisabledUntilTimestamp!==newM.communicationDisabledUntilTimestamp)emit(newM.guild,client,newM.communicationDisabledUntilTimestamp?'Zaman aşımı uygulandı':'Zaman aşımı kaldırıldı',newM.user.tag+' • '+(newM.communicationDisabledUntilTimestamp?'<t:'+Math.floor(newM.communicationDisabledUntilTimestamp/1000)+':R>':'Susturma kaldırıldı'),newM.communicationDisabledUntilTimestamp?'warning':'success');},
 message:(message,client)=>{if(message.guild&&!message.author?.bot)emit(message.guild,client,'Mesaj silindi',(message.author?.tag||'Bilinmeyen')+' • '+(message.channel?.toString()||'kanal')+'\n'+(message.content||'[Mesaj içeriği yok veya önbellekte bulunamadı]'));},
 channel:(channel,client,kind)=>emit(channel.guild,client,kind,'#'+channel.name+' (`'+channel.id+'`)')
};
