'use strict';
const {PermissionFlagsBits}=require('discord.js');
module.exports=async function(interaction,client){
 const [kind,guildId,userId]=interaction.customId.split(':');
 if(guildId!==interaction.guildId)return interaction.reply({content:'Bu panel başka bir sunucuya ait.',ephemeral:true});
 if(kind==='ticket-open'){
  const existing=client.storage.get(guildId,'ticket:'+userId);if(existing)return interaction.reply({content:'Zaten açık bir destek talebin var: <#'+existing+'>',ephemeral:true});
  const ch=await interaction.guild.channels.create({name:'destek-'+interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,20),type:0,permissionOverwrites:[{id:interaction.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:userId,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]}],reason:'MARVEX destek talebi'});
  await client.storage.set(guildId,'ticket:'+userId,ch.id);return interaction.reply({content:'Destek kanalın oluşturuldu: '+ch,ephemeral:true});
 }
 if(kind==='ticket-close'){
  if(!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels))return interaction.reply({content:'Bu işlem için kanalları yönet yetkisi gerekir.',ephemeral:true});
  await interaction.reply({content:'Destek talebi kapatılıyor…',ephemeral:true});setTimeout(()=>interaction.channel?.delete('MARVEX ticket kapatıldı').catch(()=>{}),1500);return;
 }
 return interaction.reply({content:'Geçersiz panel işlemi.',ephemeral:true});
};
