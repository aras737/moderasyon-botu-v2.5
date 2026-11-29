'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
const {embed,reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('uyari-sil').setDescription('Bir uyarı kaydını güvenli şekilde kaldırır').setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers).addIntegerOption(o=>o.setName('kayit').setDescription('Uyarı kayıt numarası').setMinValue(1).setRequired(true)),async execute(i){const id=i.options.getInteger('kayit',true),ok=await i.client.storage.deleteCase(i.guildId,id,'WARN');if(!ok)return reply(i,'Bu numarada silinebilecek bir uyarı kaydı bulunamadı.');return reply(i,{embeds:[embed(i.client,'Uyarı kaydı silindi','Uyarı kaydı #'+id+' başarıyla kaldırıldı.',COLORS.success)]});}};
