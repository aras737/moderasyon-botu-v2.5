'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('sil').setDescription('Kanaldan toplu mesaj siler').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption(o=>o.setName('adet').setDescription('2-100 mesaj').setMinValue(2).setMaxValue(100).setRequired(true)),
async execute(i){if(!i.channel?.bulkDelete)return reply(i,'⛔ Bu kanal türünde mesaj temizleme desteklenmiyor.');const n=i.options.getInteger('adet',true);await i.deferReply({ephemeral:true});const deleted=await i.channel.bulkDelete(n,true);const e=new EmbedBuilder().setColor(COLORS.success).setTitle('🧹 Mesaj temizliği tamamlandı').setDescription('🗑️ **'+deleted.size+'** mesaj silindi.\n\nDiscord, 14 günden eski mesajları toplu silme işleminde atlar.').setFooter({text:'MARVEX • Moderasyon'}).setTimestamp();return reply(i,{embeds:[e]});}
};
