const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const { loadData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('checkin')
    .setDescription('Post a Match Check-In & Ready button in your check-in channel (Admin only)')
    .addStringOption(opt =>
      opt.setName('match_id').setDescription('Match ID from /schedule list').setRequired(true)
    )
    .addChannelOption(opt =>
      opt
        .setName('channel')
        .setDescription('Check-in channel (defaults to current channel)')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageEvents)) {
      return interaction.reply({ content: 'You need Manage Events permission.', ephemeral: true });
    }

    const matchId = interaction.options.getString('match_id').trim();
    const channel = interaction.options.getChannel('channel') || interaction.channel;

    const db = loadData();
    const match = db.matches.find(m => m.id === matchId);
    if (!match) {
      return interaction.reply({ content: `Match **#${matchId}** not found.`, ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle(`Match #${match.id} Check-In`)
      .setDescription(`**${match.teamA}** vs **${match.teamB}**\n🕒 ${match.time}\n\nCaptains, click **Ready / Check-In** below to confirm your team is ready!`)
      .addFields({ name: 'Checked In', value: 'None yet' })
      .setFooter({ text: 'NAADAN LEGACY ESPORTS • valorant.ndlesports.in' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`checkin_${match.id}`)
        .setLabel('Ready / Check-In')
        .setStyle(ButtonStyle.Success)
    );

    await channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: `Check-in posted in ${channel}!`, ephemeral: true });
  },
};
