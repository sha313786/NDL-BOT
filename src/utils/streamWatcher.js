const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { loadData, saveData } = require('../data/store');

const POLL_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes
let isPolling = false;
const recentlyNotified = new Set();

async function checkYouTubeLive(handle) {
  const pathPart = handle.startsWith('UC') ? `channel/${handle}` : handle.startsWith('@') ? handle : `@${handle}`;
  const url = `https://www.youtube.com/${pathPart}/live`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) {
    console.log(`YouTube fetch ${url} returned ${res.status}`);
    return null;
  }
  const html = await res.text();

  const canonicalMatch = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})">/);
  if (!canonicalMatch || !html.includes('"isLive":true') || html.includes('"isLiveNow":false')) {
    return null;
  }

  const videoId = canonicalMatch[1];
  const titleMatch = html.match(/<title>(.*?) - YouTube<\/title>/);

  return {
    id: videoId,
    title: titleMatch ? titleMatch[1] : `${handle} is LIVE on YouTube!`,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    color: 0xff0000,
    platformLabel: 'YouTube Live',
  };
}

async function checkKickLive(username) {
  const url = `https://kick.com/api/v2/channels/${encodeURIComponent(username)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NDLBot/1.0)' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.livestream) return null;

  return {
    id: String(data.livestream.id),
    title: data.livestream.session_title || `${username} is LIVE on Kick!`,
    url: `https://kick.com/${username}`,
    thumbnail: data.livestream.thumbnail?.url || null,
    color: 0x53fc18,
    platformLabel: 'Kick Live',
  };
}

async function pollStreams(client) {
  if (isPolling) return;
  isPolling = true;
  try {
    const db = loadData();
    if (!db.streams || !db.streams.length) return;

    let changed = false;
    for (const stream of db.streams) {
      try {
        const live =
          stream.platform === 'youtube'
            ? await checkYouTubeLive(stream.handle)
            : await checkKickLive(stream.handle);

        if (!live || live.id === stream.lastLiveId) continue;

        const cacheKey = `${stream.platform}:${stream.handle.toLowerCase()}:${live.id}`;
        if (recentlyNotified.has(cacheKey)) continue;

        if (stream.tag && !live.title.toLowerCase().includes(stream.tag.toLowerCase())) {
          continue;
        }

        const channel = await client.channels.fetch(stream.discordChannelId).catch(() => null);
        if (!channel) continue;

        const embed = new EmbedBuilder()
          .setColor(live.color)
          .setTitle(`🔴 ${live.platformLabel}: ${stream.handle}`)
          .setDescription(`**${live.title}**`)
          .setURL(live.url)
          .addFields(
            { name: 'Platform', value: live.platformLabel, inline: true },
            { name: 'Channel', value: stream.handle, inline: true }
          )
          .setImage(live.thumbnail || null)
          .setFooter({ text: 'NAADAN LEGACY ESPORTS • Live Notification' })
          .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setLabel('Watch Live').setStyle(ButtonStyle.Link).setURL(live.url)
        );

        await channel.send({ content: `@everyone **${stream.handle}** is now LIVE!`, embeds: [embed], components: [row] });
        recentlyNotified.add(cacheKey);
        stream.lastLiveId = live.id;
        changed = true;
      } catch (err) {
        console.error(`Stream check error for ${stream.platform}:${stream.handle}:`, err.message);
      }
    }

    if (changed) saveData(db);
  } finally {
    isPolling = false;
  }
}

function startStreamWatcher(client) {
  pollStreams(client);
  setInterval(() => pollStreams(client), POLL_INTERVAL_MS);
}

module.exports = { startStreamWatcher };
