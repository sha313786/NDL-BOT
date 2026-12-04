const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Send an announcement or message as the NDL Esports bot (Admin only)')
    .addStringOption(opt =>
      opt.setName('message').setDescription('Message content to send').setRequired(true)
    )
    .addChannelOption(opt =>
      opt
        .setName('channel')
        .setDescription('Target channel (defaults to current channel)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName('title').setDescription('Optional embed title (leave empty for plain text)').setRequired(false)
    )
    .addAttachmentOption(opt =>
      opt.setName('file').setDescription('Optional image or file to attach').setRequired(false)
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: 'You need Manage Messages permission to use /announce.', ephemeral: true });
    }

    const message = interaction.options.getString('message');
    const channel = interaction.options.getChannel('channel') || interaction.channel;
    const title = interaction.options.getString('title');
    const attachment = interaction.options.getAttachment('file');
    const files = attachment ? [attachment.url] : [];

    if (title) {
      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle(title)
        .setDescription(message)
        .setFooter({ text: 'NAADAN LEGACY ESPORTS • valorant.ndlesports.in' })
        .setTimestamp();
      await channel.send({ embeds: [embed], files });
    } else {
      await channel.send({ content: message, files });
    }

    await interaction.reply({ content: `Message sent to ${channel}!`, ephemeral: true });
  },
};
