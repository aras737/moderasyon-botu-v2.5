'use strict';
function moderate(interaction,target){
 const actor=interaction.member,bot=interaction.guild.members.me;
 if(!actor||!bot||!target)return{ok:false,reason:'Üye bilgisi alınamadı.'};
 if(target.id===interaction.guild.ownerId)return{ok:false,reason:'Sunucu sahibine işlem yapılamaz.'};
 if([interaction.user.id,bot.id].includes(target.id))return{ok:false,reason:'Bu hedefe işlem yapılamaz.'};
 if(interaction.user.id!==interaction.guild.ownerId&&actor.roles.highest.comparePositionTo(target.roles.highest)<=0)return{ok:false,reason:'Hedef üyenin rolü senin rolüne eşit veya daha yüksek.'};
 if(bot.roles.highest.comparePositionTo(target.roles.highest)<=0)return{ok:false,reason:'Botun rolü hedef üyeden yukarıda olmalı.'};
 return{ok:true};
}
module.exports={moderate};
