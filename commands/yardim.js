'use strict';
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { reply, COLORS, emoji } = require('../utils/brand');
const GROUPS = [
 {title:'MODERASYON',icon:'koruma1',fallback:'⚖️',names:['ban','banlist','kick','mute','unmute','uyar','uyarilar','uyari-sil','sicil','sil','kilit','yavasmod']},
 {title:'TOPLULUK',icon:'n_id',fallback:'✦',names:['destek','oneri','cekilis','duyuru']},
 {title:'SEVİYE',icon:'elner_tarih',fallback:'🏆',names:['seviye','liderlik']},
 {title:'BİLGİ',icon:'kagit',fallback:'◈',names:['panel','ping','istatistik','sunucu-bilgi','kullanici-bilgi','yardim']}
];
module.exports={
 data:new SlashCommandBuilder().setName('yardim').setDescription('MARVEX komut rehberini gösterir'),
 async execute(i) {
  const available=new Map(i.client.commands.map(c=>[c.data.name,c.data.description]));
  const fields=GROUPS.map(group=>{
   const entries=group.names.filter(name=>available.has(name));
   if(!entries.length)return null;
   return {name:emoji(i.client,group.icon,group.fallback)+'  '+group.title,value:entries.map(name=>'/'+name+'  —  '+available.get(name)).join('\n'),inline:false};
  }).filter(Boolean);
  const e=new EmbedBuilder().setColor(COLORS.dark).setAuthor({name:'MARVEX  /  COMMANDS',iconURL:i.client.user.displayAvatarURL()})
   .setTitle('Komut rehberi').setDescription('Sunucu ayarlarının tamamı **/panel** içinde. Moderasyon ve topluluk komutları aşağıda.')
   .addFields(fields).setFooter({text:i.guild.name+'  •  '+available.size+' komut'}).setTimestamp();
  return reply(i,{embeds:[e]},false);
 }
};
