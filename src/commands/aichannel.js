const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { loadData, saveData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('aichannel')
    .setDescription('Set or disable the dedicated AI chat channel (Admin only)')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set the channel where the AI replies to all messages')
        .addChannelOption(opt =>
          opt
            .setName('channel')
            .setDescription('Discord text channel for AI chat')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('off').setDescription('Disable dedicated AI chat channel (bot still replies to @mentions)')
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    }

    const db = loadData();
    const sub = interaction.options.getSubcommand();

    if (sub === 'set') {
      const channel = interaction.options.getChannel('channel');
      db.aiChannelId = channel.id;
      saveData(db);
      return interaction.reply(`AI chat is now active in ${channel}! Users can also @mention me anywhere.`);
    }

    db.aiChannelId = null;
    saveData(db);
    return interaction.reply('Dedicated AI chat channel disabled. Users can still @mention me or use `/ask`.');
  },
};
