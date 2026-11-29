'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('banlist').setDescription('Sunucunun yasaklı listesini gösterir').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
async execute(i){await i.deferReply({ephemeral:true});const bans=await i.guild.bans.fetch();if(!bans.size)return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.success).setTitle('🟢 Yasaklı listesi boş').setDescription('Sunucuda yasaklı kullanıcı bulunmuyor.').setTimestamp()]});const rows=[...bans.values()].slice(0,20);const e=new EmbedBuilder().setColor(COLORS.info).setTitle('🔨 MARVEX • Yasaklı kullanıcılar').setDescription(rows.map((b,n)=>'**'+(n+1)+'.** '+b.user.tag+'\n'+b.user.id+'\nSebep: '+String(b.reason||'Belirtilmedi').slice(0,120)).join('\n\n')).setFooter({text:'Toplam '+bans.size+' yasak • İlk 20 kayıt gösteriliyor'}).setTimestamp();return reply(i,{embeds:[e]});}
};
