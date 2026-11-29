'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
module.exports={data:new SlashCommandBuilder().setName('antibot').setDescription('Yetkisiz bot ekleme korumasını yönetir').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('ac').setDescription('Anti-Bot korumasını açar'))
.addSubcommand(s=>s.setName('kapat').setDescription('Anti-Bot korumasını kapatır'))
.addSubcommand(s=>s.setName('durum').setDescription('Anti-Bot durumunu gösterir'))
.addSubcommand(s=>s.setName('guvenli-ekle').setDescription('Bir botu güvenli listeye ekler').addUserOption(o=>o.setName('bot').setDescription('Güvenilir bot hesabı').setRequired(true)))
.addSubcommand(s=>s.setName('guvenli-sil').setDescription('Bir botu güvenli listeden çıkarır').addUserOption(o=>o.setName('bot').setDescription('Listeden çıkarılacak bot').setRequired(true))),
async execute(i){const sub=i.options.getSubcommand(),s=i.client.storage;if(sub==='ac'){await s.set(i.guildId,'antiBotAktif',true);return i.reply({content:'Anti-Bot koruması açıldı.',ephemeral:true});}if(sub==='kapat'){await s.set(i.guildId,'antiBotAktif',false);return i.reply({content:'Anti-Bot koruması kapatıldı.',ephemeral:true});}if(sub==='durum')return i.reply({content:s.get(i.guildId,'antiBotAktif',false)?'Anti-Bot: Açık':'Anti-Bot: Kapalı',ephemeral:true});const bot=i.options.getUser('bot',true),list=s.get(i.guildId,'guvenliBotlar',[]);if(sub==='guvenli-ekle'){if(!bot.bot)return i.reply({content:'Seçilen hesap bir Discord botu değil.',ephemeral:true});if(!list.includes(bot.id))list.push(bot.id);await s.set(i.guildId,'guvenliBotlar',list);return i.reply({content:bot.tag+' güvenli bot listesine eklendi.',ephemeral:true});}await s.set(i.guildId,'guvenliBotlar',list.filter(x=>x!==bot.id));return i.reply({content:bot.tag+' güvenli bot listesinden çıkarıldı.',ephemeral:true});}
};
