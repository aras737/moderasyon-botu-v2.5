'use strict';
const {SlashCommandBuilder,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
const {needed}=require('../events/xp');
module.exports={data:new SlashCommandBuilder().setName('seviye').setDescription('Kullanıcının seviye ve XP bilgisini gösterir').addUserOption(o=>o.setName('uye').setDescription('Profili gösterilecek kullanıcı')),async execute(i){const user=i.options.getUser('uye')||i.user,data=i.client.storage.get(i.guildId,'xpData',{}),row=data[user.id]||{xp:0,level:0,total:0},e=new EmbedBuilder().setColor(COLORS.info).setTitle('🏆 Seviye profili • '+user.username).setThumbnail(user.displayAvatarURL({size:256})).addFields({name:'Seviye',value:String(row.level),inline:true},{name:'XP',value:row.xp+' / '+needed(row.level),inline:true},{name:'Toplam XP',value:String(row.total),inline:true}).setFooter({text:'Mesaj yazarak XP kazanabilirsin • 60 saniye bekleme'}).setTimestamp();return reply(i,{embeds:[e]});}};
