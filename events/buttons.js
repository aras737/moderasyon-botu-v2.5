'use strict';
const {PermissionFlagsBits,ChannelType}=require('discord.js');
module.exports=async function(interaction,client){
 const [kind,guildId]=interaction.customId.split(':');
 if(guildId!==interaction.guildId)return interaction.reply({content:'Bu panel başka bir sunucuya ait.',ephemeral:true});
 if(kind==='ticket-open'){
  const userId=interaction.user.id,existing=client.storage.get(guildId,'ticket:'+userId);
  if(existing)return interaction.reply({content:'Zaten açık bir destek talebin var: <#'+existing+'>',ephemeral:true});
  const ch=await interaction.guild.channels.create({name:'destek-'+interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,20),type:ChannelType.GuildText,permissionOverwrites:[{id:interaction.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:userId,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]},{id:interaction.client.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ManageChannels]}],reason:'MARVEX destek talebi'});
  await client.storage.set(guildId,'ticket:'+userId,ch.id);return interaction.reply({content:'Destek kanalın oluşturuldu: '+ch,ephemeral:true});
 }
 if(kind==='ticket-close'){
  const owner=Object.entries(client.storage.getAll(guildId).settings).find(([k,v])=>k.startsWith('ticket:')&&v===interaction.channelId)?.[0]?.slice(7);
  if(owner!==interaction.user.id&&!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels))return interaction.reply({content:'Bu ticketı kapatma yetkin yok.',ephemeral:true});
  await interaction.reply({content:'Destek talebi kapatılıyor…',ephemeral:true});
  if(owner)await client.storage.set(guildId,'ticket:'+owner,null);
  setTimeout(()=>interaction.channel?.delete('MARVEX ticket kapatıldı').catch(()=>{}),1200);return;
 }
 return interaction.reply({content:'Geçersiz panel işlemi.',ephemeral:true});
};
