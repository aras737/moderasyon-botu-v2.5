'use strict';
const {ChannelType,PermissionFlagsBits}=require('discord.js');
const storage=require('./storage');
async function create(guild){
 const [roles,channels]=await Promise.all([guild.roles.fetch(),guild.channels.fetch()]);
 const snapshot={guildId:guild.id,createdAt:Date.now(),roles:roles.filter(r=>r.id!==guild.id&&!r.managed).map(r=>({name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:r.permissions.bitfield.toString(),position:r.position})),channels:channels.filter(Boolean).map(c=>({name:c.name,type:c.type,parentId:c.parentId,position:c.position,topic:c.topic,nsfw:c.nsfw,rateLimitPerUser:c.rateLimitPerUser,bitrate:c.bitrate,userLimit:c.userLimit,permissionOverwrites:c.permissionOverwrites?.cache.map(o=>({id:o.id,type:o.type,allow:o.allow.bitfield.toString(),deny:o.deny.bitfield.toString()}))||[]}))};
 await storage.set(guild.id,'latestBackup',snapshot);return snapshot;
}
async function restore(guild){
 const snap=storage.get(guild.id,'latestBackup');if(!snap)throw Error('Kayıtlı yedek bulunamadı.');
 const report={roles:0,channels:0,errors:[]};
 for(const r of snap.roles){try{if(!guild.roles.cache.some(x=>x.name===r.name))await guild.roles.create({name:r.name,color:r.color,hoist:r.hoist,mentionable:r.mentionable,permissions:BigInt(r.permissions),reason:'MARVEX güvenli yedek kurtarma'});report.roles++;}catch(e){report.errors.push('Rol '+r.name+': '+e.message);}}
 const categories=new Map();
 for(const c of snap.channels.filter(x=>x.type===ChannelType.GuildCategory)){try{let found=guild.channels.cache.find(x=>x.type===ChannelType.GuildCategory&&x.name===c.name);if(!found)found=await guild.channels.create({name:c.name,type:ChannelType.GuildCategory,reason:'MARVEX yedek kurtarma'});categories.set(c.name,found.id);report.channels++;}catch(e){report.errors.push('Kategori '+c.name+': '+e.message);}}
 for(const c of snap.channels.filter(x=>x.type!==ChannelType.GuildCategory)){try{if(guild.channels.cache.some(x=>x.name===c.name&&x.type===c.type))continue;const parent=snap.channels.find(x=>x.type===ChannelType.GuildCategory&&x.name===c.parentName);const opts={name:c.name,type:c.type,reason:'MARVEX yedek kurtarma'};if(c.topic)opts.topic=c.topic;if(c.nsfw!==undefined)opts.nsfw=c.nsfw;if(c.rateLimitPerUser!==undefined)opts.rateLimitPerUser=c.rateLimitPerUser;if(c.bitrate)opts.bitrate=c.bitrate;if(c.userLimit)opts.userLimit=c.userLimit;if(parent&&categories.has(parent.name))opts.parent=categories.get(parent.name);await guild.channels.create(opts);report.channels++;}catch(e){report.errors.push('Kanal '+c.name+': '+e.message);}}
 return report;
}
module.exports={create,restore};
