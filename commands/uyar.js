'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
const {moderate}=require('../utils/permissions');
module.exports={data:new SlashCommandBuilder().setName('uyar').setDescription('Bir üyeye resmî uyarı kaydı ekler').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('uye').setDescription('Uyarılacak üye').setRequired(true)).addStringOption(o=>o.setName('sebep').setDescription('Uyarı sebebi').setMaxLength(400).setRequired(true)),
async execute(i){const user=i.options.getUser('uye',true),member=await i.guild.members.fetch(user.id).catch(()=>null);if(!member)return i.reply({content:'Üye sunucuda bulunamadı.',ephemeral:true});const check=moderate(i,member);if(!check.ok)return i.reply({content:check.reason,ephemeral:true});const reason=i.options.getString('sebep',true);const row=await i.client.storage.addCase(i.guildId,{type:'WARN',targetId:user.id,moderatorId:i.user.id,reason});await user.send('⚠️ '+i.guild.name+' sunucusunda uyarıldın. Sebep: '+reason+' • Kayıt #'+row.id).catch(()=>{});return i.reply('⚠️ '+user.tag+' uyarıldı. Kayıt #'+row.id);}
};
