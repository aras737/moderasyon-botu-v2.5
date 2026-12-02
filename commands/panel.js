'use strict';
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ChannelSelectMenuBuilder, RoleSelectMenuBuilder, UserSelectMenuBuilder, ChannelType } = require('discord.js');
const { COLORS, reply, emoji } = require('../utils/brand');
const { canManageRole } = require('../utils/permissions');
const backup = require('../services/sunucuYedek');
const PAGES = [['home','Genel bakış','Tüm sistemlerin durumu'],['welcome','Karşılama ve DM','Hoş geldin mesajı ve otomatik rol'],['logs','Kayıt kanalı','Moderatör ve sistem kayıtları'],['security','Güvenlik','Guard, Anti-Bot ve yedek'],['automod','Otomatik moderasyon','Spam ve mesaj filtreleri'],['voice','Ses odaları','Geçici ses odası sistemi']];
const FILTERS = [['spam','Spam'],['caps','Büyük harf']];
const toggle = (id,label,on,client,key) => new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji(client,on?'cevrimici':(key||'cevrimdisi'),on?'🟢':'⚫')).setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary);
function buildPanel(client,guild,page='home') {
 const s=client.storage,cfg=s.getAll(guild.id).settings, filters=s.get(guild.id,'automod',{});
 const channel=id=>id?'<#'+id+'>':'Ayarlanmadı', role=id=>id?'<@&'+id+'>':'Ayarlanmadı';
 const menu=new StringSelectMenuBuilder().setCustomId('panel-nav:'+guild.id).setPlaceholder('Yönetim bölümünü seç').addOptions(PAGES.map(([value,label,description])=>({value,label,description,default:value===page})));
 const rows=[new ActionRowBuilder().addComponents(menu)];
 const e=new EmbedBuilder().setColor(COLORS.dark).setAuthor({name:'MARVEX  /  CONTROL CENTER',iconURL:client.user.displayAvatarURL()}).setFooter({text:guild.name+'  •  Yönetim paneli'}).setTimestamp();
 if(page==='home') e.setTitle('Sunucu kontrol merkezi').setDescription('Sunucu ayarlarının tamamı burada. Bir bölüm seç; değişiklikler anında kaydedilir.').addFields(
  {name:'👋 Karşılama',value:channel(cfg.girisCikisKanal)+'\nDM: **'+(s.get(guild.id,'welcomeDM',true)?'Açık':'Kapalı')+'**\nOtomatik rol: '+role(cfg.autoRoleId),inline:true},
  {name:'📋 Kayıtlar',value:channel(cfg.logKanal),inline:true},
  {name:'🛡️ Güvenlik',value:'Guard: **'+(cfg.guardAktif?'Açık':'Kapalı')+'**\nAnti-Bot: **'+(cfg.antiBotAktif?'Açık':'Kapalı')+'**',inline:true},
  {name:'⚙️ AutoMod',value:FILTERS.filter(([k])=>filters[k]).length+' / 2 isteğe bağlı filtre etkin\n🔗 Bağlantı ve davet engeli daima açık',inline:true},
  {name:'🔊 Ses odaları',value:channel(cfg.sesPanelKanal),inline:true});
 else if(page==='welcome') {
  const dm=s.get(guild.id,'welcomeDM',true);
  e.setTitle('Karşılama ve üye deneyimi').setDescription('Yeni üyeye sunucuya katıldığında otomatik hoş geldin DM’i gönderilir. Sunucu içi karşılama kanalını ve otomatik rolü de buradan seç.')
   .addFields({name:'Karşılama kanalı',value:channel(cfg.girisCikisKanal),inline:true},{name:'Otomatik rol',value:role(cfg.autoRoleId),inline:true},{name:'Hoş geldin DM’i',value:dm?'🟢 Yeni üyelere gönderilir':'⚫ Gönderilmez',inline:true});
  rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:'+guild.id+':girisCikisKanal').setPlaceholder('Karşılama kanalını seç').setChannelTypes(ChannelType.GuildText)));
  rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-role:'+guild.id+':autoRoleId').setPlaceholder('Yeni üyelere verilecek rolü seç')));
  rows.push(new ActionRowBuilder().addComponents(toggle('panel-toggle:'+guild.id+':welcomeDM','Hoş geldin DM’i: '+(dm?'Açık':'Kapalı'),dm,client),new ButtonBuilder().setCustomId('panel-clear:'+guild.id+':girisCikisKanal').setLabel('Karşılama kanalını temizle').setStyle(ButtonStyle.Danger),new ButtonBuilder().setCustomId('panel-clear:'+guild.id+':autoRoleId').setLabel('Otomatik rolü temizle').setStyle(ButtonStyle.Secondary)));
 } else if(page==='logs') {
  e.setTitle('Kayıt ve denetim kanalı').setDescription('Moderasyon işlemleri, üye değişiklikleri ve otomatik güvenlik uyarıları tek kanalda toplanır.').addFields({name:'Aktif kayıt kanalı',value:channel(cfg.logKanal)});
  rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:'+guild.id+':logKanal').setPlaceholder('Kayıt kanalını seç').setChannelTypes(ChannelType.GuildText)));
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:'+guild.id+':logKanal').setLabel('Kayıt kanalını temizle').setStyle(ButtonStyle.Danger)));
 } else if(page==='security') {
  const safe=s.get(guild.id,'guvenliKisiler',[]),safeRoles=s.get(guild.id,'guvenliRoller',[]);
  e.setTitle('Güvenlik merkezi').setDescription('Anti-Raid toplu katılımı algıladığında sunucu sahibine DM ve kayıt kanalına uyarı gönderir; otomatik üye atmaz.').addFields(
   {name:'Guard / Anti-Nuke',value:cfg.guardAktif?'🟢 Etkin':'⚫ Devre dışı',inline:true},
   {name:'Anti-Bot',value:cfg.antiBotAktif?'🟢 Etkin':'⚫ Devre dışı',inline:true},
   {name:'Güvenli yetkililer',value:String(Array.isArray(safe)?safe.length:0)+' kullanıcı\n'+String(Array.isArray(safeRoles)?safeRoles.length:0)+' güvenli rol',inline:true});
  rows.push(new ActionRowBuilder().addComponents(toggle('panel-toggle:'+guild.id+':guardAktif','Guard / Anti-Nuke: '+(cfg.guardAktif?'Açık':'Kapalı'),Boolean(cfg.guardAktif),client,'koruma1'),toggle('panel-toggle:'+guild.id+':antiBotAktif','Anti-Bot: '+(cfg.antiBotAktif?'Açık':'Kapalı'),Boolean(cfg.antiBotAktif),client,'koruma1')));
  rows.push(new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('panel-safe-add:'+guild.id).setPlaceholder('Güvenli yetkili ekle')));
  rows.push(new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('panel-safe-remove:'+guild.id).setPlaceholder('Güvenli yetkiliyi kaldır')));
  rows.push(new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('panel-safe-role-toggle:'+guild.id).setPlaceholder('Güvenli rol ekle / listeden çıkar')));
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-backup:'+guild.id+':create').setLabel('Sunucu yedeği al').setEmoji(emoji(client,'kagit','📦')).setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('panel-backup:'+guild.id+':restore').setLabel('Son yedeği geri yükle').setEmoji(emoji(client,'taklit','♻️')).setStyle(ButtonStyle.Danger)));
 } else if(page==='automod') {
  e.setTitle('Otomatik moderasyon').setDescription('Spam ve aşırı büyük harf filtrelerini yönet. Bağlantı ve Discord daveti engeli güvenlik gereği daima açıktır.').addFields(
   {name:'Filtreler',value:FILTERS.map(([k,n])=>emoji(client,filters[k]?'cevrimici':'cevrimdisi',filters[k]?'🟢':'⚫')+' '+n).join('\n')},
   {name:'Sabit güvenlik kuralları',value:'🟢 Bağlantı engeli: Daima açık\n🟢 Discord daveti engeli: Daima açık'},{name:'Gerekli Discord ayarı',value:'Developer Portal üzerinden **Message Content Intent** açık olmalıdır.'});
  rows.push(new ActionRowBuilder().addComponents(...FILTERS.map(([k,n])=>toggle('panel-filter:'+guild.id+':'+k,n,Boolean(filters[k]),client,k==='link'?'kuresel':k==='spam'?'sil':'koruma1'))));
 } else if(page==='voice') {
  e.setTitle('Geçici ses odaları').setDescription('Üye seçilen ses kanalına katılınca kendisine özel oda açılır. Oda boşaldığında otomatik silinir.').addFields({name:'Oda oluşturma kanalı',value:channel(cfg.sesPanelKanal)});
  rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('panel-channel:'+guild.id+':sesPanelKanal').setPlaceholder('Tetikleyici ses kanalını seç').setChannelTypes(ChannelType.GuildVoice)));
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('panel-clear:'+guild.id+':sesPanelKanal').setLabel('Ses odası sistemini kaldır').setStyle(ButtonStyle.Danger)));
 }
 return {embeds:[e],components:rows};
}
async function handle(i,client) {
 const [kind,gid,key]=i.customId.split(':');
 if(!i.guild||gid!==i.guildId) return i.reply({content:'Bu panel başka bir sunucuya ait.',ephemeral:true});
 if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) return i.reply({content:'Bu paneli yalnızca sunucu yöneticileri kullanabilir.',ephemeral:true});
 const pageFor=k=>['girisCikisKanal','autoRoleId','welcomeDM'].includes(k)?'welcome':k==='logKanal'?'logs':k==='sesPanelKanal'?'voice':'security';
 if(kind==='panel-nav') return i.update(buildPanel(client,i.guild,i.values[0]));
 if(kind==='panel-channel') {
  if(!['girisCikisKanal','logKanal','sesPanelKanal'].includes(key)) return i.reply({content:'Geçersiz kanal ayarı.',ephemeral:true});
  await client.storage.set(gid,key,i.values[0]); return i.update(buildPanel(client,i.guild,pageFor(key)));
 }
 if(kind==='panel-role') {
  if(key!=='autoRoleId') return i.reply({content:'Geçersiz rol ayarı.',ephemeral:true});
  const role=await i.guild.roles.fetch(i.values[0]).catch(()=>null),member=await i.guild.members.fetch(i.user.id).catch(()=>null);
  if(!role||!member||!canManageRole(i.guild,member,role)) return i.reply({content:'Bu rolü veremem. Botun rol sırasını ve izinlerini kontrol et.',ephemeral:true});
  await client.storage.set(gid,key,role.id); return i.update(buildPanel(client,i.guild,'welcome'));
 }
 if(kind==='panel-toggle') {
  if(!['guardAktif','antiBotAktif','welcomeDM'].includes(key)) return i.reply({content:'Geçersiz ayar.',ephemeral:true});
  const next=!client.storage.get(gid,key,key==='welcomeDM');
  if(key==='guardAktif'&&next) {
   await i.deferUpdate();
   try { const snap=await backup.create(i.guild); await client.storage.set(gid,key,true); await i.followUp({content:'🛡️ Guard etkinleştirildi; ilk yedek alındı ('+snap.roles.length+' rol, '+snap.channels.length+' kanal).',ephemeral:true}); }
   catch(err) { await i.followUp({content:'Guard etkinleştirilemedi; yedek alınamadı: '+String(err.message||err).slice(0,300),ephemeral:true}); }
   return i.editReply(buildPanel(client,i.guild,'security'));
  }
  await client.storage.set(gid,key,next); return i.update(buildPanel(client,i.guild,pageFor(key)));
 }
 if(kind==='panel-filter') {
  if(!FILTERS.some(([k])=>k===key)) return i.reply({content:'Geçersiz filtre.',ephemeral:true});
  const config=client.storage.get(gid,'automod',{}); config[key]=!config[key]; await client.storage.set(gid,'automod',config);
  return i.update(buildPanel(client,i.guild,'automod'));
 }
 if(kind==='panel-clear') {
  if(!['girisCikisKanal','logKanal','sesPanelKanal','autoRoleId'].includes(key)) return i.reply({content:'Bu ayar temizlenemez.',ephemeral:true});
  await client.storage.set(gid,key,null); return i.update(buildPanel(client,i.guild,pageFor(key)));
 }
 if(kind==='panel-safe-role-toggle') {
  const list=client.storage.get(gid,'guvenliRoller',[]),id=i.values[0],role=await i.guild.roles.fetch(id).catch(()=>null);
  if(!role||role.managed||role.id===i.guild.id||role.position>=i.guild.members.me.roles.highest.position)return i.reply({content:'Bu rol güvenli listeye eklenemez. Botun rol sırasını kontrol et.',ephemeral:true});
  const next=list.includes(id)?list.filter(x=>x!==id):[...new Set([...list,id])];
  await client.storage.set(gid,'guvenliRoller',next);return i.update(buildPanel(client,i.guild,'security'));
 }
 if(kind==='panel-safe-add'||kind==='panel-safe-remove') {
  const list=client.storage.get(gid,'guvenliKisiler',[]),id=i.values[0];
  const next=kind==='panel-safe-add'?[...new Set([...list,id])]:list.filter(x=>x!==id);
  await client.storage.set(gid,'guvenliKisiler',next); return i.update(buildPanel(client,i.guild,'security'));
 }
 if(kind==='panel-backup') {
  if(key==='restore') {
   const row=new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('panel-backup-confirm:'+gid+':'+i.user.id).setLabel('Evet, yedeği geri yükle').setEmoji(emoji(client,'taklit','♻️')).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('panel-backup-cancel:'+gid+':'+i.user.id).setLabel('Vazgeç').setStyle(ButtonStyle.Secondary)
   );
   return i.reply({content:'⚠️ **Geri yükleme onayı**\nBu işlem sunucudaki mevcut rol ve kanal ayarlarını değiştirebilir. Yalnızca güvendiğin, doğru sunucuya ait yedeği uygula. Onaylamadan önce emin ol.',components:[row],ephemeral:true});
  }
  await i.deferUpdate();
  try { const snap=await backup.create(i.guild); await i.followUp({content:'📦 Yedek tamamlandı: '+snap.roles.length+' rol, '+snap.channels.length+' kanal.',ephemeral:true}); }
  catch(err) { await i.followUp({content:'Yedek işlemi başarısız: '+String(err.message||err).slice(0,400),ephemeral:true}); }
  return i.editReply(buildPanel(client,i.guild,'security'));
 }
 if(kind==='panel-backup-cancel') {
  if(key!==i.user.id) return i.reply({content:'Bu onay sana ait değil.',ephemeral:true});
  return i.update({content:'İşlem iptal edildi.',components:[]});
 }
 if(kind==='panel-backup-confirm') {
  if(key!==i.user.id) return i.reply({content:'Bu onay sana ait değil.',ephemeral:true});
  await i.update({content:'♻️ Yedek doğrulanıyor ve kurtarma başlatılıyor…',components:[]});
  try {
   const r=await backup.restore(i.guild);
   await i.followUp({content:'♻️ Geri yükleme tamamlandı. '+(r.roles+r.updatedRoles)+' rol, '+(r.channels+r.updatedChannels)+' kanal işlendi. Hata: '+r.errors.length+(r.errors.length?'\\n'+r.errors.slice(0,5).join('\\n'):'') ,ephemeral:true});
  } catch(err) { await i.followUp({content:'Yedek işlemi başarısız: '+String(err.message||err).slice(0,400),ephemeral:true}); }
  return;
 }
 return i.reply({content:'Panel işlemi tanınmadı.',ephemeral:true});
}
module.exports={data:new SlashCommandBuilder().setName('panel').setDescription('MARVEX sunucu yönetim merkezini açar').setDefaultMemberPermissions(PermissionFlagsBits.Administrator),async execute(i,client){if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)&&i.user.id!==i.guild.ownerId)return reply(i,'Yönetim paneli yalnızca sunucu yöneticilerine açıktır.');return reply(i,buildPanel(client,i.guild,'home'));},buildPanel,handle};
