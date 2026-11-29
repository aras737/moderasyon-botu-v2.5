'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');const {moderate}=require('../utils/permissions');
module.exports={data:new SlashCommandBuilder().setName('unmute').setDescription('Üyenin zaman aşımını kaldırır').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('uye').setDescription('Üye').setRequired(true)),
async execute(i){const u=i.options.getUser('uye',true),m=await i.guild.members.fetch(u.id).catch(()=>null);if(!m)return i.reply({content:'Üye bulunamadı.',ephemeral:true});const p=moderate(i,m);if(!p.ok)return i.reply({content:p.reason,ephemeral:true});await m.timeout(null,'Zaman aşımı kaldırıldı | '+i.user.tag);const c=await i.client.storage.addCase(i.guildId,{type:'UNTIMEOUT',targetId:u.id,moderatorId:i.user.id,reason:'Yetkili tarafından kaldırıldı'});return i.reply('🔊 '+u.tag+' susturması kaldırıldı. Kayıt #'+c.id);}
};
