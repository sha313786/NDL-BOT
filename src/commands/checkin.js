const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const { loadData, saveData } = require('../data/store');

function buildCheckinMessage(match) {
  const embed = new EmbedBuilder()
    .setColor(0xff4655)
    .setTitle(`Match #${match.id} Check-In`)
    .setDescription(
      `**${match.teamA}** vs **${match.teamB}**\n🕒 ${match.time}\n\nCaptains, click **Ready / Check-In** below to confirm your team is ready!`
    )
    .addFields({ name: 'Checked In', value: match.checkedIn?.length ? match.checkedIn.join('\n') : 'None yet' })
    .setFooter({ text: 'NAADAN LEGACY ESPORTS • valorant.ndlesports.in' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`checkin_${match.id}`)
      .setLabel('Ready / Check-In')
      .setStyle(ButtonStyle.Success)
  );

  return { embeds: [embed], components: [row] };
}

module.exports = {
  buildCheckinMessage,
  data: new SlashCommandBuilder()
    .setName('checkin')
    .setDescription('Configure automatic match check-in reminders (Admin only)')
    .addSubcommand(sub =>
      sub
        .setName('setchannel')
        .setDescription('Set your existing check-in channel for automatic match reminders')
        .addChannelOption(opt =>
          opt
            .setName('channel')
            .setDescription('Your existing match check-in channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('post')
        .setDescription('Manually post a check-in for a specific match')
        .addStringOption(opt =>
          opt.setName('match_id').setDescription('Match ID from /schedule list').setRequired(true)
        )
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageEvents)) {
      return interaction.reply({ content: 'You need Manage Events permission.', ephemeral: true });
    }

    const db = loadData();
    const sub = interaction.options.getSubcommand();

    if (sub === 'setchannel') {
      const channel = interaction.options.getChannel('channel');
      db.checkinChannelId = channel.id;
      saveData(db);
      return interaction.reply(
        `Automatic match check-in reminders will now be posted in ${channel} whenever a match is scheduled!`
      );
    }

    const matchId = interaction.options.getString('match_id').trim();
    const match = db.matches.find(m => m.id === matchId);
    if (!match) {
      return interaction.reply({ content: `Match **#${matchId}** not found.`, ephemeral: true });
    }

    const targetChannel = db.checkinChannelId
      ? await interaction.client.channels.fetch(db.checkinChannelId).catch(() => interaction.channel)
      : interaction.channel;

    await targetChannel.send(buildCheckinMessage(match));
    match.checkinPosted = true;
    saveData(db);

    await interaction.reply({ content: `Check-in posted in ${targetChannel}!`, ephemeral: true });
  },
};
