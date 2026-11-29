'use strict';
const {EmbedBuilder}=require('discord.js');
async function emit(guild,client,title,description){
 const id=client.storage.get(guild.id,'logKanal');if(!id)return;
 const ch=await guild.channels.fetch(id).catch(()=>null);if(!ch?.isTextBased())return;
 const embed=new EmbedBuilder().setColor(0xAEB7C2).setTitle('MARVEX • '+title).setDescription((description||'Detay yok.').slice(0,4000)).setTimestamp();
 await ch.send({embeds:[embed],allowedMentions:{parse:[]}}).catch(e=>console.error('[MARVEX LOG]',e));
}
module.exports={
 ban:(ban,client)=>emit(ban.guild,client,'Yasaklama',ban.user.tag+' ('+ban.user.id+')'),
 member:(oldM,newM,client)=>{if(oldM.communicationDisabledUntilTimestamp!==newM.communicationDisabledUntilTimestamp)emit(newM.guild,client,'Zaman aşımı',newM.user.tag+' • '+(newM.communicationDisabledUntilTimestamp?'<t:'+Math.floor(newM.communicationDisabledUntilTimestamp/1000)+':R>':'kaldırıldı'));},
 message:(message,client)=>{if(message.guild&&!message.author?.bot)emit(message.guild,client,'Mesaj silindi',(message.author?.tag||'Bilinmeyen')+' • '+(message.channel?.toString()||'kanal')+'\n'+(message.content||'[Mesaj içeriği yok veya önbellekte bulunamadı]'));},
 channel:(channel,client,kind)=>emit(channel.guild,client,kind,'#'+channel.name+' ('+channel.id+')')
};
