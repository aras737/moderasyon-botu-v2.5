'use strict';
const {ChannelType,PermissionFlagsBits}=require('discord.js');
const creationCooldowns=new Map();
const CREATION_COOLDOWN_MS=8000;
async function update(oldState,newState,client){
 const guild=newState.guild||oldState.guild;
 if(oldState.channelId&&oldState.channelId!==newState.channelId){
  const owner=client.storage.get(guild.id,'tempRoom:'+oldState.channelId);
  const old=oldState.channel;
  if(owner&&old&&old.members.size===0){await old.delete('MARVEX boş geçici odayı temizledi').catch(()=>{});await client.storage.set(guild.id,'tempRoom:'+oldState.channelId,null);}
 }
 const trigger=client.storage.get(guild.id,'sesPanelKanal');
 if(!trigger||newState.channelId!==trigger||oldState.channelId===trigger||!newState.member)return;
 const key=guild.id+':'+newState.member.id,now=Date.now();
 if((creationCooldowns.get(key)||0)>now)return;
 creationCooldowns.set(key,now+CREATION_COOLDOWN_MS);
 if(creationCooldowns.size>5000)for(const [id,until] of creationCooldowns)if(until<=now)creationCooldowns.delete(id);
 const categoryId=client.storage.get(guild.id,'sesKategori',null);
 const channel=await guild.channels.create({name:(newState.member.displayName||'Üye')+' • Oda',type:ChannelType.GuildVoice,parent:categoryId||undefined,permissionOverwrites:[{id:newState.member.id,allow:[PermissionFlagsBits.Connect,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.MoveMembers]},{id:guild.roles.everyone.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect]}],reason:'MARVEX geçici ses odası'});
 await newState.setChannel(channel).catch(async()=>channel.delete().catch(()=>{}));
 await client.storage.set(guild.id,'tempRoom:'+channel.id,newState.member.id);
}
module.exports={update};
