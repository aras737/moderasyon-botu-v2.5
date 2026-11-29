'use strict';
const {SlashCommandBuilder,PermissionFlagsBits}=require('discord.js');
const {reply}=require('../utils/brand');
module.exports={data:new SlashCommandBuilder().setName('yavasmod').setDescription('Kanalın yavaş mod süresini ayarlar').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels).addIntegerOption(o=>o.setName('saniye').setDescription('0 kapatır; en fazla 21600 saniye').setMinValue(0).setMaxValue(21600).setRequired(true)),async execute(i){if(!i.channel?.setRateLimitPerUser)return reply(i,'Bu kanalda yavaş mod desteklenmiyor.');const seconds=i.options.getInteger('saniye',true);await i.channel.setRateLimitPerUser(seconds,'MARVEX • '+i.user.tag);return reply(i,seconds?'🐢 Yavaş mod '+seconds+' saniye olarak ayarlandı.':'⚡ Yavaş mod kapatıldı.');}};
