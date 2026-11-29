'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,ChannelType}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('giris-cikis').setDescription('Üye giriş/çıkış mesajlarını ayarlar').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('kanal').setDescription('Bildirim kanalını ayarla').addChannelOption(o=>o.setName('kanal').setDescription('Metin kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true)))
.addSubcommand(s=>s.setName('durum').setDescription('Mevcut ayarı göster'))
.addSubcommand(s=>s.setName('kapat').setDescription('Giriş/çıkış mesajlarını kapat')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='kanal'){const c=i.options.getChannel('kanal',true);await i.client.storage.set(i.guildId,'girisCikisKanal',c.id);return i.reply({content:'Giriş/çıkış kanalı '+c+' olarak ayarlandı.',ephemeral:true});}if(sub==='kapat'){await i.client.storage.set(i.guildId,'girisCikisKanal',null);return i.reply({content:'Giriş/çıkış mesajları kapatıldı.',ephemeral:true});}const id=i.client.storage.get(i.guildId,'girisCikisKanal');return i.reply({content:id?'Aktif kanal: <#'+id+'>':'Sistem kapalı.',ephemeral:true});}
};
