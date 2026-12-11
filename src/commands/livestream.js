const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { loadData, saveData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('livestream')
    .setDescription('Manage YouTube & Kick live stream notifications')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a YouTube or Kick channel for live notifications (Admin only)')
        .addStringOption(opt =>
          opt
            .setName('platform')
            .setDescription('Streaming platform')
            .setRequired(true)
            .addChoices(
              { name: 'YouTube', value: 'youtube' },
              { name: 'Kick', value: 'kick' }
            )
        )
        .addStringOption(opt =>
          opt
            .setName('channel_handle')
            .setDescription('YouTube @handle / Channel ID (e.g. @ndlesports) or Kick username')
            .setRequired(true)
        )
        .addChannelOption(opt =>
          opt
            .setName('discord_channel')
            .setDescription('Discord channel to post notifications in')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt
            .setName('tag')
            .setDescription('Optional tag/keyword required in stream title (e.g. #NDL)')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub.setName('list').setDescription('List all tracked YouTube & Kick channels')
    )
    .addSubcommand(sub =>
      sub
        .setName('edit')
        .setDescription('Edit an existing live stream alert (Admin only)')
        .addStringOption(opt =>
          opt.setName('channel_handle').setDescription('Channel handle/username to edit').setRequired(true)
        )
        .addChannelOption(opt =>
          opt
            .setName('discord_channel')
            .setDescription('New Discord channel for notifications')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
        .addStringOption(opt =>
          opt
            .setName('tag')
            .setDescription('New tag/keyword filter (type "none" to clear)')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove a tracked channel (Admin only)')
        .addStringOption(opt =>
          opt.setName('channel_handle').setDescription('Channel handle/username to remove').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('test')
        .setDescription('Send a sample live notification to test the embed (Admin only)')
        .addChannelOption(opt =>
          opt
            .setName('discord_channel')
            .setDescription('Channel to send the test notification to (defaults to current)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const db = loadData();
    if (!db.streams) db.streams = [];

    if (sub === 'list') {
      if (!db.streams.length) {
        return interaction.reply({ content: 'No live stream channels are currently tracked.', ephemeral: true });
      }
      const lines = db.streams.map(
        s => `• **${s.platform.toUpperCase()}**: \`${s.handle}\` → <#${s.discordChannelId}>${s.tag ? ` (Tag: \`${s.tag}\`)` : ''}`
      );
      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle('NDL Esports — Tracked Live Streams')
        .setDescription(lines.join('\n'));
      return interaction.reply({ embeds: [embed] });
    }

    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: 'You need Manage Server permission to configure live streams.', ephemeral: true });
    }

    if (sub === 'add') {
      const platform = interaction.options.getString('platform');
      const handle = interaction.options.getString('channel_handle').trim();
      const discordChannel = interaction.options.getChannel('discord_channel');
      const tag = interaction.options.getString('tag')?.trim() || null;

      const exists = db.streams.some(
        s => s.platform === platform && s.handle.toLowerCase() === handle.toLowerCase()
      );
      if (exists) {
        return interaction.reply({ content: `**${handle}** (${platform}) is already tracked!`, ephemeral: true });
      }

      db.streams.push({
        platform,
        handle,
        discordChannelId: discordChannel.id,
        tag,
        lastLiveId: null,
      });
      saveData(db);

      return interaction.reply({
        content: `Added **${platform.toUpperCase()}** channel \`${handle}\`${tag ? ` (Tag filter: \`${tag}\`)` : ''}! Live notifications will be posted in ${discordChannel}.`,
      });
    }

    if (sub === 'edit') {
      const handle = interaction.options.getString('channel_handle').trim();
      const stream = db.streams.find(s => s.handle.toLowerCase() === handle.toLowerCase());
      if (!stream) {
        return interaction.reply({ content: `Channel \`${handle}\` not found.`, ephemeral: true });
      }

      const newChannel = interaction.options.getChannel('discord_channel');
      const newTag = interaction.options.getString('tag');

      if (newChannel) stream.discordChannelId = newChannel.id;
      if (newTag !== null) {
        stream.tag = newTag.trim().toLowerCase() === 'none' ? null : newTag.trim();
      }
      saveData(db);

      return interaction.reply({
        content: `Updated \`${stream.handle}\`: Discord channel <#${stream.discordChannelId}>${stream.tag ? `, Tag: \`${stream.tag}\`` : ', No tag filter'}.`,
      });
    }

    if (sub === 'remove') {
      const handle = interaction.options.getString('channel_handle').trim();
      const before = db.streams.length;
      db.streams = db.streams.filter(s => s.handle.toLowerCase() !== handle.toLowerCase());
      if (db.streams.length === before) {
        return interaction.reply({ content: `Channel \`${handle}\` not found.`, ephemeral: true });
      }
      saveData(db);
      return interaction.reply({ content: `Removed \`${handle}\` from live notifications.` });
    }

    if (sub === 'test') {
      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      const targetChannel = interaction.options.getChannel('discord_channel') || interaction.channel;

      const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle('🔴 YouTube Live: @ndlesports (TEST)')
        .setDescription('**NDL Inaugural Valorant Tournament — Live Stream Test #NDL**')
        .setURL('https://valorant.ndlesports.in')
        .addFields(
          { name: 'Platform', value: 'YouTube Live', inline: true },
          { name: 'Channel', value: '@ndlesports', inline: true }
        )
        .setFooter({ text: 'NAADAN LEGACY ESPORTS • Live Notification' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('Watch Live')
          .setStyle(ButtonStyle.Link)
          .setURL('https://valorant.ndlesports.in')
      );

      await targetChannel.send({ content: '**@ndlesports** is now LIVE! (Test)', embeds: [embed], components: [row] });
      return interaction.reply({ content: `Test notification sent to ${targetChannel}!`, ephemeral: true });
    }
  },
};
