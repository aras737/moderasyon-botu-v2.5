'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('ses-paneli').setDescription('Geçici ses odası panelini ayarlar').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
.addSubcommand(s=>s.setName('kur').setDescription('Katılma odası kanalını seç').addChannelOption(o=>o.setName('kanal').setDescription('Tetikleyici ses kanalı').addChannelTypes(ChannelType.GuildVoice).setRequired(true)))
.addSubcommand(s=>s.setName('kapat').setDescription('Geçici oda sistemini kapat'))
.addSubcommand(s=>s.setName('durum').setDescription('Sistem durumunu göster')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='kur'){const c=i.options.getChannel('kanal',true);await i.client.storage.set(i.guildId,'sesPanelKanal',c.id);return i.reply({content:'Geçici oda tetikleyicisi '+c+' olarak ayarlandı.',ephemeral:true});}if(sub==='kapat'){await i.client.storage.set(i.guildId,'sesPanelKanal',null);return i.reply({content:'Geçici oda sistemi kapatıldı.',ephemeral:true});}const id=i.client.storage.get(i.guildId,'sesPanelKanal');return i.reply({content:id?'Tetikleyici: <#'+id+'>':'Sistem kapalı.',ephemeral:true});}
};
