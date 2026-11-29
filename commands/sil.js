'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('sil').setDescription('Kanaldan toplu mesaj siler').setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages).addIntegerOption(o=>o.setName('adet').setDescription('1-100 mesaj').setMinValue(1).setMaxValue(100).setRequired(true)),
async execute(i){const n=i.options.getInteger('adet',true);const deleted=await i.channel.bulkDelete(n,true);return i.reply({content:deleted.size+' mesaj silindi. 14 günden eski mesajlar Discord tarafından atlanır.',ephemeral:true});}
};
