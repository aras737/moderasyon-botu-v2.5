'use strict';
const {EmbedBuilder,MessageFlags}=require('discord.js');

const COLORS=Object.freeze({
 primary:0xAEB8C4,
 success:0x36B982,
 warning:0xE7AD52,
 danger:0xE45D68,
 info:0x75A9D6,
 dark:0x252B34,
 muted:0x788493
});

// Kullanıcının MARVEX için gönderdiği özel sunucu emojileri.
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
const NAMES=Object.freeze({
 elner_tarih:'elner_tarih',n_id:'n_id',taklit:'taklit',sil:'sil',
 baarsz:'baarsz',kuresel:'kuresel',kagit:'kagit',yasaklandi:'yasaklandi',
 cevrimdisi:'cevrimdisi',cevrimici:'cevrimici',koruma1:'koruma1'
});
function emoji(_client,key,fallback=''){
 if(key==='marvex'&&process.env.MARVEX_EMOJI&&/^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/.test(process.env.MARVEX_EMOJI))return process.env.MARVEX_EMOJI;
 const id=EMOJIS[key];
 return id?'<:'+NAMES[key]+':'+id+'>':fallback;
}
function embed(client,title,description,color=COLORS.primary){
 const e=new EmbedBuilder().setColor(color)
  .setAuthor({name:'MARVEX  /  CONTROL CENTER',iconURL:client?.user?.displayAvatarURL?.()})
  .setTitle(emoji(client,'koruma1','◆')+'  '+title)
  .setDescription(description||'İşlem hakkında ek bilgi bulunmuyor.')
  .setFooter({text:'MARVEX  •  PREMIUM SERVER MANAGEMENT'})
  .setTimestamp();
 return e;
}
function polish(client,input){
 const list=Array.isArray(input)?input:[input];
 return list.map(item=>{
  if(!item)return item;
  const e=EmbedBuilder.from(item);
  const data=e.toJSON();
  if(!data.author)e.setAuthor({name:'MARVEX  /  CONTROL CENTER',iconURL:client?.user?.displayAvatarURL?.()});
  else e.setAuthor({name:data.author.name||'MARVEX  /  CONTROL CENTER',iconURL:data.author.icon_url||client?.user?.displayAvatarURL?.(),url:data.author.url});
  e.setFooter({text:'MARVEX  •  PREMIUM SERVER MANAGEMENT',iconURL:client?.user?.displayAvatarURL?.()});
  if(!data.color)e.setColor(COLORS.primary);
  if(!data.timestamp)e.setTimestamp();
  return e;
 });
}
async function reply(i,payload,ephemeral=true){
 let body;
 if(typeof payload==='string')body={embeds:[embed(i.client,'İşlem bilgisi',emoji(i.client,'kagit','ℹ️')+'  '+payload)]};
 else{
  body={...payload};
  if(typeof body.content==='string'&&!body.embeds){
   body.embeds=[embed(i.client,'İşlem bilgisi',emoji(i.client,'kagit','ℹ️')+'  '+body.content)];
   delete body.content;
  }
  if(body.embeds)body.embeds=polish(i.client,body.embeds);
 }
 if(ephemeral&&!i.deferred)body.flags=MessageFlags.Ephemeral;
 if(i.deferred)return i.editReply(body);
 if(i.replied)return i.followUp(body);
 return i.reply(body);
}
function safeText(value,max=1000){return String(value??'').replace(/\u0000/g,'').slice(0,max);}
module.exports={COLORS,EMOJIS,emoji,embed,reply,safeText,polish};
