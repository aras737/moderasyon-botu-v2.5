'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('uyari-sil').setDescription('Bir uyarı kaydını siler').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addIntegerOption(o=>o.setName('kayit').setDescription('Uyarı kayıt numarası').setMinValue(1).setRequired(true)),
async execute(i){const id=i.options.getInteger('kayit',true),all=i.client.storage.getAll(i.guildId),row=all.cases.find(x=>x.id===id&&x.type==='WARN');if(!row)return i.reply({content:'Bu numarada uyarı kaydı bulunamadı.',ephemeral:true});all.cases=all.cases.filter(x=>x.id!==id);await i.client.storage.flush();return i.reply({content:'Uyarı #'+id+' silindi.',ephemeral:true});}
};
