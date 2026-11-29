'use strict';
const {SlashCommandBuilder,PermissionFlagsBits,EmbedBuilder}=require('discord.js');
const backup=require('../services/sunucuYedek');
module.exports={data:new SlashCommandBuilder().setName('koruma').setDescription('MARVEX Guard yönetimi').setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
.addSubcommand(s=>s.setName('ac').setDescription('Anti-Raid / Anti-Nuke korumasını açar'))
.addSubcommand(s=>s.setName('kapat').setDescription('Koruma sistemini kapatır'))
.addSubcommand(s=>s.setName('durum').setDescription('Koruma durumunu gösterir'))
.addSubcommand(s=>s.setName('yedek-al').setDescription('Sunucu yapısının yedeğini alır'))
.addSubcommand(s=>s.setName('geri-yukle').setDescription('Son yedekteki eksik rolleri ve kanalları geri kurar'))
.addSubcommand(s=>s.setName('guvenli-ekle').setDescription('Bir yetkiliyi Guard güvenli listesine ekler').addUserOption(o=>o.setName('uye').setDescription('Güvenilir kullanıcı').setRequired(true)))
.addSubcommand(s=>s.setName('guvenli-sil').setDescription('Bir yetkiliyi Guard güvenli listesinden çıkarır').addUserOption(o=>o.setName('uye').setDescription('Listeden çıkarılacak kullanıcı').setRequired(true))),
async execute(i){const sub=i.options.getSubcommand(),s=i.client.storage;
if(sub==='ac'){await i.deferReply({ephemeral:true});const snap=await backup.create(i.guild);await s.set(i.guildId,'guardAktif',true);return i.editReply('🔒 MARVEX Guard açıldı. İlk güvenli yedek alındı ('+snap.roles.length+' rol, '+snap.channels.length+' kanal).');}
if(sub==='kapat'){await s.set(i.guildId,'guardAktif',false);return i.reply({content:'Guard devre dışı bırakıldı.',ephemeral:true});}
if(sub==='durum'){const e=new EmbedBuilder().setColor(0xAEB7C2).setTitle('MARVEX Guard').addFields({name:'Durum',value:s.get(i.guildId,'guardAktif',false)?'🟢 Açık':'🔴 Kapalı'},{name:'Eşik',value:'5 korumalı işlem / 1 saniye'},{name:'Kurtarma',value:'Eksik rol ve kanallar, yönetici onayıyla /koruma geri-yukle üzerinden kurulur.'},{name:'Güvenli kullanıcı',value:String(s.get(i.guildId,'guvenliKisiler',[]).length)});return i.reply({embeds:[e],ephemeral:true});}
if(sub==='yedek-al'){await i.deferReply({ephemeral:true});const snap=await backup.create(i.guild);return i.editReply('✅ Yedek alındı. '+snap.roles.length+' rol, '+snap.channels.length+' kanal kaydedildi.');}
if(sub==='geri-yukle'){await i.deferReply({ephemeral:true});const result=await backup.restore(i.guild);return i.editReply('Geri yükleme tamamlandı. Rol: '+result.roles+', kanal: '+result.channels+', hata: '+result.errors.length+(result.errors.length?'\n'+result.errors.slice(0,5).join('\n'):''));}
const user=i.options.getUser('uye',true),list=s.get(i.guildId,'guvenliKisiler',[]);if(sub==='guvenli-ekle'){if(!list.includes(user.id))list.push(user.id);await s.set(i.guildId,'guvenliKisiler',list);return i.reply({content:user.tag+' Guard güvenli listesine eklendi.',ephemeral:true});}
await s.set(i.guildId,'guvenliKisiler',list.filter(x=>x!==user.id));return i.reply({content:user.tag+' Guard güvenli listesinden çıkarıldı.',ephemeral:true});
}};
