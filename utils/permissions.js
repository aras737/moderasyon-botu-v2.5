'use strict';
const {PermissionFlagsBits}=require('discord.js');
async function moderate(i,target,action='moderate'){
 const actor=i.member?.roles?.highest?i.member:await i.guild?.members?.fetch(i.user.id).catch(()=>null);
 const bot=i.guild?.members?.me||await i.guild?.members?.fetchMe().catch(()=>null);
 if(!actor||!bot||!target)return{ok:false,reason:'Üye veya bot yetkileri alınamadı.'};
 const required={ban:PermissionFlagsBits.BanMembers,kick:PermissionFlagsBits.KickMembers,mute:PermissionFlagsBits.ModerateMembers,warn:PermissionFlagsBits.ModerateMembers,moderate:PermissionFlagsBits.ModerateMembers}[action]||PermissionFlagsBits.ModerateMembers;
 if(!i.memberPermissions?.has(required)&&i.user.id!==i.guild.ownerId)return{ok:false,reason:'Bu işlem için gerekli Discord yetkin bulunmuyor.'};
 if(!bot.permissions.has(required))return{ok:false,reason:'MARVEX rolünde gerekli Discord yetkisi yok.'};
 if(target.id===i.guild.ownerId)return{ok:false,reason:'Sunucu sahibine işlem yapılamaz.'};
 if([i.user.id,bot.id].includes(target.id))return{ok:false,reason:'Bu hedefe işlem yapılamaz.'};
 if(i.user.id!==i.guild.ownerId&&actor.roles.highest.comparePositionTo(target.roles.highest)<=0)return{ok:false,reason:'Hedefin en yüksek rolü senin rolüne eşit veya daha yüksek.'};
 if(bot.roles.highest.comparePositionTo(target.roles.highest)<=0)return{ok:false,reason:'MARVEX rolünü hedef üyenin rollerinin üzerine taşımalısın.'};
 if(action==='ban'&&!target.bannable)return{ok:false,reason:'MARVEX bu üyeyi yasaklayamıyor. Rol sıralamasını kontrol et.'};
 if(action==='kick'&&!target.kickable)return{ok:false,reason:'MARVEX bu üyeyi sunucudan atamıyor. Rol sıralamasını kontrol et.'};
 if(action==='mute'&&!target.moderatable)return{ok:false,reason:'MARVEX bu üyeye zaman aşımı uygulayamıyor.'};
 return{ok:true};
}
function canManage(i,permission=PermissionFlagsBits.ManageGuild){return Boolean(i.memberPermissions?.has(permission)||i.user.id===i.guild?.ownerId);}
function canManageRole(guild,actor,role){if(!guild||!actor||!role||role.managed||role.id===guild.id)return false;if(actor.id!==guild.ownerId&&actor.roles.highest.comparePositionTo(role)<=0)return false;return Boolean(guild.members.me&&guild.members.me.roles.highest.comparePositionTo(role)>0);}
module.exports={moderate,canManage,canManageRole};
