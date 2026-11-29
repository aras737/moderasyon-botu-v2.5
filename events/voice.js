'use strict';
const {ChannelType,PermissionFlagsBits}=require('discord.js');
async function update(oldState,newState,client){
 const guild=newState.guild||oldState.guild;
 if(oldState.channelId&&oldState.channelId!==newState.channelId){
  const owner=client.storage.get(guild.id,'tempRoom:'+oldState.channelId);
  const old=oldState.channel;
  if(owner&&old&&old.members.size===0){await old.delete('MARVEX boş geçici odayı temizledi').catch(()=>{});await client.storage.set(guild.id,'tempRoom:'+oldState.channelId,null);}
 }
 const trigger=client.storage.get(guild.id,'sesPanelKanal');
 if(!trigger||newState.channelId!==trigger||oldState.channelId===trigger||!newState.member)return;
 const categoryId=client.storage.get(guild.id,'sesKategori',null);
 const channel=await guild.channels.create({name:(newState.member.displayName||'Üye')+' • Oda',type:ChannelType.GuildVoice,parent:categoryId||undefined,permissionOverwrites:[{id:newState.member.id,allow:[PermissionFlagsBits.Connect,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.MoveMembers]},{id:guild.roles.everyone.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect]}],reason:'MARVEX geçici ses odası'});
 await newState.setChannel(channel).catch(async()=>channel.delete().catch(()=>{}));
 await client.storage.set(guild.id,'tempRoom:'+channel.id,newState.member.id);
}
module.exports={update};
