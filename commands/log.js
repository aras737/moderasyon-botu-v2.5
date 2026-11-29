'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('log').setDescription('Log kanalını yapılandırır').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('kanal').setDescription('Log kanalını seç').addChannelOption(o=>o.setName('kanal').setDescription('Metin kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true)))
.addSubcommand(s=>s.setName('durum').setDescription('Log ayarını göster'))
.addSubcommand(s=>s.setName('kapat').setDescription('Log bildirimlerini kapat')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='kanal'){const ch=i.options.getChannel('kanal',true);await i.client.storage.set(i.guildId,'logKanal',ch.id);return i.reply({content:'Log kanalı '+ch+' olarak ayarlandı.',ephemeral:true});}if(sub==='kapat'){await i.client.storage.set(i.guildId,'logKanal',null);return i.reply({content:'Log kanalı kapatıldı.',ephemeral:true});}const id=i.client.storage.get(i.guildId,'logKanal');return i.reply({content:id?'Log kanalı: <#'+id+'>':'Log kanalı ayarlanmamış.',ephemeral:true});}
};
