const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { loadData, saveData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('schedule')
    .setDescription('View or add tournament match schedules')
    .addSubcommand(sub =>
      sub.setName('list').setDescription('List upcoming scheduled matches')
    )
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Schedule a new match (Admin only)')
        .addStringOption(opt => opt.setName('team_a').setDescription('First team').setRequired(true))
        .addStringOption(opt => opt.setName('team_b').setDescription('Second team').setRequired(true))
        .addStringOption(opt => opt.setName('time').setDescription('Match date & time (e.g. Dec 10, 8:00 PM IST)').setRequired(true))
        .addStringOption(opt => opt.setName('map').setDescription('Map or Best-of format (e.g. BO3)').setRequired(false))
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const db = loadData();

    if (sub === 'list') {
      const upcoming = db.matches.filter(m => m.status === 'scheduled');
      if (!upcoming.length) {
        return interaction.reply({ content: 'No upcoming matches scheduled.', ephemeral: true });
      }

      const lines = upcoming.map(
        m => `**#${m.id}** | **${m.teamA}** vs **${m.teamB}**\n🕒 ${m.time}${m.format ? ` • ${m.format}` : ''}`
      );
      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle('NDL Esports — Upcoming Matches')
        .setDescription(lines.join('\n\n'))
        .setFooter({ text: 'valorant.ndlesports.in' });

      return interaction.reply({ embeds: [embed] });
    }

    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageEvents)) {
      return interaction.reply({ content: 'You need Manage Events permission to schedule matches.', ephemeral: true });
    }

    const teamA = interaction.options.getString('team_a').trim();
    const teamB = interaction.options.getString('team_b').trim();
    const time = interaction.options.getString('time').trim();
    const format = interaction.options.getString('map')?.trim() || 'BO1';

    const match = {
      id: (db.matches.length + 1).toString(),
      teamA,
      teamB,
      time,
      format,
      status: 'scheduled',
      result: null,
    };

    db.matches.push(match);
    saveData(db);

    const embed = new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle(`Match #${match.id} Scheduled`)
      .addFields(
        { name: 'Matchup', value: `**${teamA}** vs **${teamB}**`, inline: true },
        { name: 'Time', value: time, inline: true },
        { name: 'Format', value: format, inline: true }
      )
      .setFooter({ text: 'valorant.ndlesports.in' });

    await interaction.reply({ embeds: [embed] });
  },
};
