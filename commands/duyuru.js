'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType,EmbedBuilder}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('duyuru').setDescription('Sunucuda embed duyuru yayınlar').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
.addChannelOption(o=>o.setName('kanal').setDescription('Duyuru kanalı').addChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setRequired(true))
.addStringOption(o=>o.setName('baslik').setDescription('Duyuru başlığı').setMaxLength(200).setRequired(true))
.addStringOption(o=>o.setName('mesaj').setDescription('Duyuru metni').setMaxLength(4000).setRequired(true)),
async execute(i){const ch=i.options.getChannel('kanal',true),title=i.options.getString('baslik',true),body=i.options.getString('mesaj',true);const e=new EmbedBuilder().setColor(0xAEB7C2).setTitle(title).setDescription(body).setFooter({text:'MARVEX • Resmî Duyuru'}).setTimestamp();await ch.send({embeds:[e],allowedMentions:{parse:[]}});return i.reply({content:'Duyuru '+ch+' kanalında yayınlandı.',ephemeral:true});}
};
