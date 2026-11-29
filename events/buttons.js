'use strict';
const {PermissionFlagsBits,ChannelType,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle}=require('discord.js');
const opening=new Set(),closing=new Set();
module.exports=async function(i,client){
 const [kind,guildId]=i.customId.split(':');
 if(guildId!==i.guildId)return i.reply({content:'Bu panel başka bir sunucuya ait.',ephemeral:true});
 if(kind==='suggest-approve'||kind==='suggest-reject'){
  if(!i.memberPermissions?.has(PermissionFlagsBits.ManageMessages)&&!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild))return i.reply({content:'Önerileri değerlendirmek için Mesajları Yönet veya Sunucuyu Yönet yetkisi gerekir.',ephemeral:true});
  if(!i.message.embeds[0])return i.reply({content:'Öneri mesajı okunamadı.',ephemeral:true});
  const old=i.message.embeds[0],approved=kind==='suggest-approve',updated=EmbedBuilder.from(old).setColor(approved?0x35B779:0xE05252).addFields({name:'Karar',value:(approved?'✅ Kabul edildi':'❌ Reddedildi')+' • '+i.user.tag});
  await i.update({embeds:[updated],components:[]});return;
 }
 if(kind==='ticket-open'){
  const userId=i.user.id,key=guildId+':'+userId;if(opening.has(key))return i.reply({content:'Talebin hazırlanıyor, lütfen bekle.',ephemeral:true});opening.add(key);
  try{const existing=client.storage.get(guildId,'ticket:'+userId);if(existing&&await i.guild.channels.fetch(existing).catch(()=>null))return i.reply({content:'Zaten açık bir destek talebin var: <#'+existing+'>',ephemeral:true});
   const staffRole=client.storage.get(guildId,'destekRol'),overwrites=[{id:i.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:userId,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]},{id:client.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageChannels]}];
   if(staffRole&&i.guild.roles.cache.has(staffRole))overwrites.push({id:staffRole,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]});
   const channel=await i.guild.channels.create({name:'destek-'+i.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,18)+'-'+i.user.id.slice(-4),type:ChannelType.GuildText,permissionOverwrites:overwrites,reason:'MARVEX destek talebi'});
   await client.storage.set(guildId,'ticket:'+userId,channel.id);
   const closeRow=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket-close:'+guildId).setLabel('Talebi kapat').setEmoji('🔒').setStyle(ButtonStyle.Danger));
   const e=new EmbedBuilder().setColor(0xAEB7C2).setTitle('🎫 Destek talebin açıldı').setDescription('Merhaba <@'+userId+'>! Sorununu ve gerekli ayrıntıları bu kanala yaz. Destek ekibimiz seninle ilgilenecek.').setFooter({text:'MARVEX • Destek Merkezi'}).setTimestamp();
   await channel.send({content:staffRole?'<@&'+staffRole+'>':'',embeds:[e],components:[closeRow],allowedMentions:{parse:[],roles:staffRole?[staffRole]:[]}});
   return i.reply({content:'Destek kanalın oluşturuldu: '+channel,ephemeral:true});
  }finally{opening.delete(key);}
 }
 if(kind==='ticket-close'){
  const key=guildId+':'+i.channelId;if(closing.has(key))return i.reply({content:'Bu talep zaten kapatılıyor.',ephemeral:true});
  const all=client.storage.getAll(guildId),owner=Object.entries(all.settings).find(([k,v])=>k.startsWith('ticket:')&&v===i.channelId)?.[0]?.slice(7),staffRole=client.storage.get(guildId,'destekRol');
  const staff=Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)||(staffRole&&i.member.roles.cache.has(staffRole)));
  if(owner!==i.user.id&&!staff)return i.reply({content:'Bu ticketı kapatmaya yetkin yok.',ephemeral:true});
  closing.add(key);await i.reply({content:'🔒 Destek talebi kapatılıyor…',ephemeral:true});if(owner)await client.storage.set(guildId,'ticket:'+owner,null);
  setTimeout(()=>i.channel?.delete('MARVEX ticket kapatıldı').catch(()=>{}).finally(()=>closing.delete(key)),1500);return;
 }
 return i.reply({content:'Geçersiz panel işlemi.',ephemeral:true});
};
