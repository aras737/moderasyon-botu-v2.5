'use strict';
const {ChannelType,PermissionFlagsBits}=require('discord.js');
async function update(oldState,newState,client){
 const guild=newState.guild||oldState.guild;const trigger=client.storage.get(guild.id,'sesPanelKanal');if(!trigger)return;
 if(newState.channelId!==trigger||oldState.channelId===trigger)return;
 const categoryId=client.storage.get(guild.id,'sesKategori',null);
 const channel=await guild.channels.create({name:(newState.member.displayName||'Üye')+' • Oda',type:ChannelType.GuildVoice,parent:categoryId||undefined,permissionOverwrites:[{id:newState.member.id,allow:[PermissionFlagsBits.Connect,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.MoveMembers]},{id:guild.roles.everyone.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect]}],reason:'MARVEX geçici ses odası'});
 await newState.setChannel(channel).catch(async()=>channel.delete().catch(()=>{}));
 await client.storage.set(guild.id,'tempRoom:'+channel.id,newState.member.id);
}
module.exports={update};
