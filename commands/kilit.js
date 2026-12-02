'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
const {reply}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('kilit').setDescription('Mevcut metin kanalını kilitler veya açar').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
.addSubcommand(s=>s.setName('ac').setDescription('Kanalı kilitler'))
.addSubcommand(s=>s.setName('kapat').setDescription('Kanal kilidini kaldırır')),
async execute(i){if(!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)&&i.user.id!==i.guild.ownerId)return reply(i,'Bu işlem için Kanalları Yönet yetkisi gerekir.');if(!i.guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels))return reply(i,'MARVEX rolünde Kanalları Yönet yetkisi bulunmuyor.');if(!i.channel?.isTextBased())return reply(i,'Bu komut metin kanalında kullanılmalı.');const lock=i.options.getSubcommand()==='ac';await i.channel.permissionOverwrites.edit(i.guild.roles.everyone,{SendMessages:lock?false:null,AddReactions:lock?false:null},{reason:'MARVEX kanal '+(lock?'kilidi':'kilit açma')+' • '+i.user.tag});return reply(i,lock?'🔒 Kanal kilitlendi. Yetkililer yazmaya devam edebilir.':'🔓 Kanal kilidi kaldırıldı.');}};
