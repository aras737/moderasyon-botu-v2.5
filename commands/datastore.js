'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('datastore').setDescription('Sunucu yapılandırma anahtarlarını yönetir').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('liste').setDescription('Yapılandırma anahtarlarını listeler'))
.addSubcommand(s=>s.setName('sil').setDescription('Bir yapılandırma anahtarını sıfırlar').addStringOption(o=>o.setName('anahtar').setDescription('Silinecek anahtar').setRequired(true))),
async execute(i){const all=i.client.storage.getAll(i.guildId);if(i.options.getSubcommand()==='liste'){const keys=Object.keys(all.settings);return i.reply({content:keys.length?'Ayar anahtarları: '+keys.join(', '):'Henüz ayar kaydı yok.',ephemeral:true});}const key=i.options.getString('anahtar',true);const allowed=['logKanal','girisCikisKanal','sesPanelKanal','sesKategori','destekKanal','destekKategori','guardAktif','antiBotAktif','guvenliBotlar'];if(!allowed.includes(key))return i.reply({content:'Bu anahtar güvenlik nedeniyle bu komutla silinemez veya bilinmiyor.',ephemeral:true});await i.client.storage.set(i.guildId,key,null);return i.reply({content:key+' sıfırlandı.',ephemeral:true});}
};
