'use strict';
const {ChannelType,PermissionFlagsBits}=require('discord.js');
const storage=require('./storage');

function overwritePayload(guild,channel,snapshot,roleMap){
 const result=[];
 for(const item of snapshot.permissionOverwrites||[]){
  let id=item.id;
  if(roleMap.has(id)) id=roleMap.get(id);
  else if(id!==guild.id&&!guild.roles.cache.has(id)&&!guild.members.cache.has(id)) continue;
  try{result.push({id,type:item.type,allow:BigInt(item.allow),deny:BigInt(item.deny)});}catch{}
 }
 return result;
}
async function create(guild){
 const [roles,channels]=await Promise.all([guild.roles.fetch(),guild.channels.fetch()]);
 const snapshot={guildId:guild.id,createdAt:Date.now(),
  roles:roles.filter(r=>r.id!==guild.id&&!r.managed).map(r=>({id:r.id,name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:r.permissions.bitfield.toString(),position:r.position})),
  channels:channels.filter(Boolean).map(c=>({id:c.id,name:c.name,type:c.type,parentId:c.parentId,parentName:c.parent?.name||null,position:c.position,topic:c.topic,nsfw:c.nsfw,rateLimitPerUser:c.rateLimitPerUser,bitrate:c.bitrate,userLimit:c.userLimit,permissionOverwrites:c.permissionOverwrites?.cache.map(o=>({id:o.id,type:o.type,allow:o.allow.bitfield.toString(),deny:o.deny.bitfield.toString()}))||[]}))};
 await storage.set(guild.id,'latestBackup',snapshot);return snapshot;
}
async function restore(guild){
 const snap=storage.get(guild.id,'latestBackup');
 if(!snap||snap.guildId!==guild.id||!Array.isArray(snap.roles)||!Array.isArray(snap.channels))throw Error('Bu sunucuya ait geçerli bir yedek bulunamadı.');
 if(Date.now()-snap.createdAt>7*24*60*60*1000)throw Error('Yedek 7 günden eski; otomatik kurtarma güvenlik için durduruldu.');
 const me=guild.members.me||await guild.members.fetchMe();
 if(!me.permissions.has(PermissionFlagsBits.ManageRoles)||!me.permissions.has(PermissionFlagsBits.ManageChannels))throw Error('MARVEX rolünde Rolleri Yönet ve Kanalları Yönet izinleri gerekli.');
 const report={roles:0,channels:0,updatedRoles:0,updatedChannels:0,errors:[]},roleMap=new Map([[guild.id,guild.id]]),categoryMap=new Map();
 let currentRoles=await guild.roles.fetch();
 for(const r of snap.roles){
  try{
   let found=currentRoles.get(r.id)||currentRoles.find(x=>x.name===r.name&&!x.managed);
   const payload={name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:BigInt(r.permissions),reason:'MARVEX güvenli yedek kurtarma'};
   if(found){if(found.managed||found.id===guild.id)continue;await found.edit(payload);report.updatedRoles++;}
   else{found=await guild.roles.create(payload);report.roles++;}
   roleMap.set(r.id,found.id);
  }catch(e){report.errors.push('Rol '+r.name+': '+e.message);}
 }
 const current=await guild.channels.fetch();
 for(const c of snap.channels.filter(x=>x.type===ChannelType.GuildCategory)){
  try{
   let found=current.get(c.id)||current.find(x=>x.type===ChannelType.GuildCategory&&x.name===c.name);
   if(!found){found=await guild.channels.create({name:c.name,type:ChannelType.GuildCategory,reason:'MARVEX yedek kurtarma'});report.channels++;}
   else report.updatedChannels++;
   await found.edit({name:c.name,position:c.position,permissionOverwrites:overwritePayload(guild,found,c,roleMap),reason:'MARVEX kategori yedek kurtarma'});
   categoryMap.set(c.id,found.id);
  }catch(e){report.errors.push('Kategori '+c.name+': '+e.message);}
 }
 for(const c of snap.channels.filter(x=>x.type!==ChannelType.GuildCategory)){
  try{
   let found=current.get(c.id)||current.find(x=>x.name===c.name&&x.type===c.type);
   const opts={name:c.name,position:c.position,permissionOverwrites:overwritePayload(guild,null,c,roleMap),reason:'MARVEX yedek kurtarma'};
   if(c.topic!==undefined)opts.topic=c.topic;
   if(c.nsfw!==undefined)opts.nsfw=c.nsfw;
   if(c.rateLimitPerUser!==undefined)opts.rateLimitPerUser=c.rateLimitPerUser;
   if(c.bitrate!==undefined&&c.bitrate!==null)opts.bitrate=c.bitrate;
   if(c.userLimit!==undefined&&c.userLimit!==null)opts.userLimit=c.userLimit;
   if(c.parentId&&categoryMap.has(c.parentId))opts.parent=categoryMap.get(c.parentId);
   if(found){await found.edit(opts);report.updatedChannels++;}
   else{found=await guild.channels.create({...opts,type:c.type});report.channels++;}
  }catch(e){report.errors.push('Kanal '+c.name+': '+e.message);}
 }
 return report;
}
module.exports={create,restore,overwritePayload};
