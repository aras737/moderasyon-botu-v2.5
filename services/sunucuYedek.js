'use strict';
const {ChannelType}=require('discord.js');
const storage=require('./storage');
async function create(guild){
 const [roles,channels]=await Promise.all([guild.roles.fetch(),guild.channels.fetch()]);
 const snapshot={guildId:guild.id,createdAt:Date.now(),
  roles:roles.filter(r=>r.id!==guild.id&&!r.managed).map(r=>({id:r.id,name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:r.permissions.bitfield.toString(),position:r.position})),
  channels:channels.filter(Boolean).map(c=>({id:c.id,name:c.name,type:c.type,parentId:c.parentId,parentName:c.parent?.name||null,position:c.position,topic:c.topic,nsfw:c.nsfw,rateLimitPerUser:c.rateLimitPerUser,bitrate:c.bitrate,userLimit:c.userLimit,permissionOverwrites:c.permissionOverwrites?.cache.map(o=>({id:o.id,type:o.type,allow:o.allow.bitfield.toString(),deny:o.deny.bitfield.toString()}))||[]}))};
 await storage.set(guild.id,'latestBackup',snapshot);return snapshot;
}
async function restore(guild){
 const snap=storage.get(guild.id,'latestBackup');if(!snap)throw Error('Kayıtlı yedek bulunamadı.');
 if(Date.now()-snap.createdAt>7*24*60*60*1000)throw Error('Yedek 7 günden eski; otomatik kurtarma güvenlik için durduruldu.');
 const report={roles:0,channels:0,errors:[]},roleMap=new Map(),categoryMap=new Map();
 const currentRoles=await guild.roles.fetch();
 for(const r of snap.roles){try{let found=currentRoles.find(x=>x.name===r.name);if(!found)found=await guild.roles.create({name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:BigInt(r.permissions),reason:'MARVEX güvenli yedek kurtarma'});roleMap.set(r.id,found.id);report.roles++;}catch(e){report.errors.push('Rol '+r.name+': '+e.message);}}
 const current=await guild.channels.fetch();
 for(const c of snap.channels.filter(x=>x.type===ChannelType.GuildCategory)){try{let found=current.find(x=>x.type===ChannelType.GuildCategory&&x.name===c.name);if(!found)found=await guild.channels.create({name:c.name,type:ChannelType.GuildCategory,reason:'MARVEX yedek kurtarma'});categoryMap.set(c.id,found.id);report.channels++;}catch(e){report.errors.push('Kategori '+c.name+': '+e.message);}}
 for(const c of snap.channels.filter(x=>x.type!==ChannelType.GuildCategory)){try{let found=current.find(x=>x.name===c.name&&x.type===c.type);if(!found){const opts={name:c.name,type:c.type,reason:'MARVEX yedek kurtarma'};if(c.topic)opts.topic=c.topic;if(c.nsfw!==undefined)opts.nsfw=c.nsfw;if(c.rateLimitPerUser!==undefined)opts.rateLimitPerUser=c.rateLimitPerUser;if(c.bitrate)opts.bitrate=c.bitrate;if(c.userLimit)opts.userLimit=c.userLimit;if(c.parentId&&categoryMap.has(c.parentId))opts.parent=categoryMap.get(c.parentId);const overwrites=[];for(const o of c.permissionOverwrites||[]){const mapped=roleMap.get(o.id)||o.id;if(mapped===guild.id||roleMap.has(o.id)||guild.members.cache.has(o.id))overwrites.push({id:mapped,allow:BigInt(o.allow),deny:BigInt(o.deny)});}if(overwrites.length)opts.permissionOverwrites=overwrites;found=await guild.channels.create(opts);}report.channels++;}catch(e){report.errors.push('Kanal '+c.name+': '+e.message);}}
 return report;
}
module.exports={create,restore};
