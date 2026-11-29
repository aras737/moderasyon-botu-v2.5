'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
const {reply}=require('../utils/brand');
const {canManageRole}=require('../utils/permissions');
module.exports={data:new SlashCommandBuilder().setName('otorol').setDescription('Yeni katılan üyelere otomatik rol verir').setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
.addSubcommand(s=>s.setName('ayarla').setDescription('Otomatik rolü belirler').addRoleOption(o=>o.setName('rol').setDescription('Yeni üyeye verilecek rol').setRequired(true)))
.addSubcommand(s=>s.setName('durum').setDescription('Otomatik rol ayarını göster'))
.addSubcommand(s=>s.setName('kapat').setDescription('Otomatik rol sistemini kapat')),
async execute(i){const sub=i.options.getSubcommand();if(sub==='ayarla'){const role=i.options.getRole('rol',true);if(!canManageRole(i.guild,i.member,role))return reply(i,'Bu rolü yönetemezsin. Rol sıralamasını ve bot yetkilerini kontrol et.');await i.client.storage.set(i.guildId,'autoRoleId',role.id);return reply(i,'✅ Otomatik rol '+role+' olarak ayarlandı.');}if(sub==='kapat'){await i.client.storage.set(i.guildId,'autoRoleId',null);return reply(i,'🔕 Otomatik rol sistemi kapatıldı.');}const id=i.client.storage.get(i.guildId,'autoRoleId');return reply(i,id?'🟢 Otomatik rol aktif: <@&'+id+'>':'Otomatik rol sistemi kapalı.');}};
