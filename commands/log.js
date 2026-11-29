'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('log').setDescription('Log kanalını yapılandırır').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('kanal').setDescription('Log kanalını seç').addChannelOption(o=>o.setName('kanal').setDescription('Metin kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true)))
.addSubcommand(s=>s.setName('durum').setDescription('Log ayarını göster')).addSubcommand(s=>s.setName('kapat').setDescription('Log bildirimlerini kapat')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='kanal'){const channel=i.options.getChannel('kanal',true);await i.client.storage.set(i.guildId,'logKanal',channel.id);return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.success).setTitle('📋 MARVEX log sistemi').setDescription('🟢 Log kanalı '+channel+' olarak ayarlandı.').setTimestamp()]});}if(sub==='kapat'){await i.client.storage.set(i.guildId,'logKanal',null);return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.warning).setTitle('🔕 Log sistemi').setDescription('Log bildirimleri kapatıldı.').setTimestamp()]});}const id=i.client.storage.get(i.guildId,'logKanal');return reply(i,{embeds:[new EmbedBuilder().setColor(id?COLORS.success:COLORS.warning).setTitle('📋 Log sistemi durumu').setDescription(id?'🟢 Aktif kanal: <#'+id+'>':'🔴 Log kanalı ayarlanmamış.').setTimestamp()]});}
};
