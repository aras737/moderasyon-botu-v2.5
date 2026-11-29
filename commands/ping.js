'use strict';
const {SlashCommandBuilder,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('ping').setDescription('Bot bağlantı gecikmesini gösterir'),async execute(i,c){const e=new EmbedBuilder().setColor(COLORS.info).setTitle('🌐 MARVEX • Sistem durumu').addFields({name:'📡 WebSocket',value:c.ws.ping+' ms',inline:true},{name:'⚡ Komut yanıtı',value:(Date.now()-i.createdTimestamp)+' ms',inline:true},{name:'🟢 Bağlantı',value:'Aktif',inline:true}).setFooter({text:'MARVEX • Sistem kontrolü'}).setTimestamp();return reply(i,{embeds:[e]});}};
