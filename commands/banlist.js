'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('banlist').setDescription('Sunucunun yasaklı listesini gösterir').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
async execute(i){await i.deferReply({ephemeral:true});const bans=await i.guild.bans.fetch();if(!bans.size)return i.editReply('Sunucuda yasaklı kullanıcı yok.');const lines=[...bans.values()].slice(0,40).map((b,n)=>(n+1)+'. '+b.user.tag+' — '+b.user.id);return i.editReply('**Yasaklılar ('+bans.size+')**\n'+lines.join('\n')+(bans.size>40?'\nİlk 40 kayıt gösterildi.':''));}
};
