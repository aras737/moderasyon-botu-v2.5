'use strict';
const {EmbedBuilder}=require('discord.js');
async function send(guild,client,kind,user){const id=client.storage.get(guild.id,'girisCikisKanal');if(!id)return;const ch=await guild.channels.fetch(id).catch(()=>null);if(!ch?.isTextBased())return;const embed=new EmbedBuilder().setColor(0xAEB7C2).setTitle(kind==='join'?'Üye katıldı':'Üye ayrıldı').setDescription(user.tag+' ('+user.id+')').setThumbnail(user.displayAvatarURL({size:128})).setTimestamp();await ch.send({embeds:[embed]}).catch(console.error);}
module.exports={join:(m,c)=>send(m.guild,c,'join',m.user),leave:(m,c)=>send(m.guild,c,'leave',m.user)};
