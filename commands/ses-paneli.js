'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('ses-paneli').setDescription('Geçici ses odası panelini ayarlar').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
.addSubcommand(s=>s.setName('kur').setDescription('Katılma odası kanalını seç').addChannelOption(o=>o.setName('kanal').setDescription('Tetikleyici ses kanalı').addChannelTypes(ChannelType.GuildVoice).setRequired(true)))
.addSubcommand(s=>s.setName('kapat').setDescription('Geçici oda sistemini kapat')).addSubcommand(s=>s.setName('durum').setDescription('Sistem durumunu göster')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='kur'){const channel=i.options.getChannel('kanal',true);await i.client.storage.set(i.guildId,'sesPanelKanal',channel.id);return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.success).setTitle('🔊 Geçici ses odaları').setDescription('🟢 Tetikleyici kanal '+channel+' olarak ayarlandı.').setTimestamp()]});}if(sub==='kapat'){await i.client.storage.set(i.guildId,'sesPanelKanal',null);return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.warning).setTitle('🔕 Geçici ses odaları').setDescription('Sistem kapatıldı.').setTimestamp()]});}const id=i.client.storage.get(i.guildId,'sesPanelKanal');return reply(i,{embeds:[new EmbedBuilder().setColor(id?COLORS.success:COLORS.warning).setTitle('🔊 Ses odası sistemi').setDescription(id?'🟢 Tetikleyici: <#'+id+'>':'🔴 Sistem kapalı.').setTimestamp()]});}
};
