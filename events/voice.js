'use strict';
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const creationCooldowns = new Map();
const CREATION_COOLDOWN_MS = 8000;

function roomName(member) {
  const clean = String(member.displayName || member.user?.username || 'Uye').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return (clean || 'Uye') + ' odasi';
}
async function update(oldState, newState, client) {
  const guild = newState.guild || oldState.guild;
  if (oldState.channelId && oldState.channelId !== newState.channelId) {
    const owner = client.storage.get(guild.id, 'tempRoom:' + oldState.channelId);
    const old = oldState.channel;
    if (owner && old && old.members?.size === 0) {
      await old.delete('MARVEX boş geçici odayı temizledi').catch(() => {});
      await client.storage.set(guild.id, 'tempRoom:' + oldState.channelId, null);
    }
  }
  const trigger = client.storage.get(guild.id, 'sesPanelKanal');
  if (!trigger || newState.channelId !== trigger || oldState.channelId === trigger || !newState.member || newState.member.user?.bot) return;
  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    console.error('[MARVEX] Geçici oda için Kanalları Yönet yetkisi yok:', guild.id);
    return;
  }
  const key = guild.id + ':' + newState.member.id;
  const now = Date.now();
  if ((creationCooldowns.get(key) || 0) > now) return;
  creationCooldowns.set(key, now + CREATION_COOLDOWN_MS);
  if (creationCooldowns.size > 5000) for (const [id, until] of creationCooldowns) if (until <= now) creationCooldowns.delete(id);
  const channel = await guild.channels.create({
    name: roomName(newState.member),
    type: ChannelType.GuildVoice,
    parent: newState.channel?.parentId || undefined,
    permissionOverwrites: [
      { id: newState.member.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.ManageChannels] },
      { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }
    ],
    reason: 'MARVEX geçici ses odası'
  }).catch(error => { console.error('[MARVEX] Geçici oda açılamadı:', error.message); return null; });
  if (!channel) return;
  const moved = await newState.setChannel(channel).then(() => true).catch(async () => { await channel.delete().catch(() => {}); return false; });
  if (moved) await client.storage.set(guild.id, 'tempRoom:' + channel.id, newState.member.id);
}
module.exports = { update, roomName };
