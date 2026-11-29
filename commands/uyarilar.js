'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('uyarilar').setDescription('Bir üyenin uyarı geçmişini gösterir').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addUserOption(o=>o.setName('uye').setDescription('Geçmişi gösterilecek üye').setRequired(true)),
async execute(i){const user=i.options.getUser('uye',true),rows=i.client.storage.getCases(i.guildId).filter(x=>x.targetId===user.id&&x.type==='WARN').slice(0,15);if(!rows.length)return i.reply({content:user.tag+' için uyarı kaydı bulunamadı.',ephemeral:true});const lines=rows.map(x=>'#'+x.id+' • '+x.reason+' • <@'+x.moderatorId+'> • '+new Date(x.createdAt).toLocaleDateString('tr-TR'));return i.reply({content:'**'+user.tag+' — Uyarı geçmişi**\n'+lines.join('\n'),ephemeral:true});}
};
