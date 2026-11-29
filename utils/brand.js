'use strict';
const {EmbedBuilder,MessageFlags}=require('discord.js');
const COLORS=Object.freeze({primary:0x8795A8,success:0x36B37E,warning:0xE5A33B,danger:0xE05252,info:0x6688EE,dark:0x252A33});
const EMOJIS=Object.freeze({
 elner_tarih:'1505158205460844565',
 n_id:'1505158042738491464',
 taklit:'1505157853994815530',
 sil:'1505147967907037275',
 baarsz:'1505146967817326675',
 kuresel:'1505146647221374977',
 kagit:'1505146388596391977',
 yasaklandi:'1505146022588842095',
 cevrimdisi:'1505145553925832704',
 cevrimici:'1505145208046878730',
 koruma1:'1505143174190989352'
});
const NAMES=Object.freeze({elner_tarih:'elner_tarih',n_id:'n_id',taklit:'taklit',sil:'sil',baarsz:'baarsz',kuresel:'küresel',kagit:'Kağıt',yasaklandi:'yasaklandi',cevrimdisi:'Çevrimdışı',cevrimici:'çevrimiçi',koruma1:'koruma1'});
function emoji(_client,key,fallback=''){if(key==='marvex'&&process.env.MARVEX_EMOJI&&/^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/.test(process.env.MARVEX_EMOJI))return process.env.MARVEX_EMOJI;const id=EMOJIS[key];return id?'<:'+NAMES[key]+':'+id+'>':fallback;}
function embed(client,title,description,color=COLORS.primary){return new EmbedBuilder().setColor(color).setTitle(emoji(client,'koruma1','◆')+'  MARVEX  /  '+title).setDescription(description||'Bilgi bulunamadı.').setFooter({text:'MARVEX • Yönetim ve güvenlik'}).setTimestamp();}
async function reply(i,payload,ephemeral=true){const body=typeof payload==='string'?{content:payload}:{...payload};if(ephemeral)body.flags=MessageFlags.Ephemeral;if(i.deferred||i.replied)return i.followUp(body);return i.reply(body);}
function safeText(value,max=1000){return String(value??'').replace(/\u0000/g,'').slice(0,max);}
module.exports={COLORS,EMOJIS,emoji,embed,reply,safeText};
