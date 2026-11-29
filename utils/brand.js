'use strict';
const { EmbedBuilder, MessageFlags } = require('discord.js');
const COLORS = Object.freeze({primary:0xAEB7C2,success:0x35B779,warning:0xE5A33B,danger:0xE05252,info:0x6688EE});
function emoji(client,fallback=''){const value=process.env.MARVEX_EMOJI;return value&&/^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/.test(value)?value:fallback;}
function embed(client,title,description,color=COLORS.primary){return new EmbedBuilder().setColor(color).setTitle((emoji(client,'◆')||'')+' MARVEX • '+title).setDescription(description||'Bilgi bulunamadı.').setFooter({text:'MARVEX • Yönetim ve güvenlik'}).setTimestamp();}
async function reply(i,payload,ephemeral=true){const body=typeof payload==='string'?{content:payload}:{...payload};if(ephemeral)body.ephemeral=true;if(i.deferred||i.replied)return i.followUp(body);return i.reply(body);}
function safeText(value,max=1000){return String(value??'').replace(/\u0000/g,'').slice(0,max);}
module.exports={COLORS,emoji,embed,reply,safeText};
