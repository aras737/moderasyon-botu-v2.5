'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,EmbedBuilder}=require('discord.js');
const {reply,COLORS}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('datastore').setDescription('Sunucu yapılandırma anahtarlarını yönetir').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('liste').setDescription('Yapılandırma anahtarlarını listeler'))
.addSubcommand(s=>s.setName('sil').setDescription('Bir yapılandırma anahtarını sıfırlar').addStringOption(o=>o.setName('anahtar').setDescription('Silinecek anahtar').setRequired(true))),
async execute(i){const all=i.client.storage.getAll(i.guildId);if(i.options.getSubcommand()==='liste'){const keys=Object.keys(all.settings);const e=new EmbedBuilder().setColor(COLORS.info).setTitle('🗄️ MARVEX • Veri deposu').setDescription(keys.length?keys.map(k=>'• '+k).join('\n'):'Henüz ayar kaydı yok.').setFooter({text:keys.length+' yapılandırma anahtarı'}).setTimestamp();return reply(i,{embeds:[e]});}const key=i.options.getString('anahtar',true),allowed=['logKanal','girisCikisKanal','sesPanelKanal','sesKategori','destekKanal','destekKategori','guardAktif','antiBotAktif','guvenliBotlar'];if(!allowed.includes(key))return reply(i,'⛔ Bu anahtar güvenlik nedeniyle bu komutla silinemez veya bilinmiyor.');await i.client.storage.set(i.guildId,key,null);return reply(i,{embeds:[new EmbedBuilder().setColor(COLORS.success).setTitle('🧹 Ayar sıfırlandı').setDescription('🟢 '+key+' ayarı sıfırlandı.').setTimestamp()]});}
};
