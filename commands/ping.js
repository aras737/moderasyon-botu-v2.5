'use strict';
const {SlashCommandBuilder,EmbedBuilder}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('ping').setDescription('Bot bağlantı gecikmesini gösterir'),async execute(i,c){const e=new EmbedBuilder().setColor(0xAEB7C2).setTitle('MARVEX • Sistem').addFields({name:'WebSocket',value:c.ws.ping+' ms',inline:true},{name:'Yanıt',value:(Date.now()-i.createdTimestamp)+' ms',inline:true}).setTimestamp();return i.reply({embeds:[e],ephemeral:true});}};
