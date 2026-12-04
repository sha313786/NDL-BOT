const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { loadData, saveData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('register')
    .setDescription('Register your team for the NDL Esports Valorant Tournament')
    .addStringOption(opt =>
      opt.setName('team_name').setDescription('Your team name').setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('captain_riot_id').setDescription('Captain Riot ID (e.g. Player#TAG)').setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('roster').setDescription('Comma-separated Riot IDs of players').setRequired(true)
    ),

  async execute(interaction) {
    const teamName = interaction.options.getString('team_name').trim();
    const captainRiotId = interaction.options.getString('captain_riot_id').trim();
    const roster = interaction.options
      .getString('roster')
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);

    const db = loadData();
    const exists = db.teams.some(t => t.name.toLowerCase() === teamName.toLowerCase());
    if (exists) {
      return interaction.reply({
        content: `Team **${teamName}** is already registered!`,
        ephemeral: true,
      });
    }

    const team = {
      id: Date.now().toString(),
      name: teamName,
      captainDiscordId: interaction.user.id,
      captainRiotId,
      roster,
      registeredAt: new Date().toISOString(),
    };

    db.teams.push(team);
    saveData(db);

    const embed = new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle('NDL Esports — Team Registered')
      .addFields(
        { name: 'Team', value: teamName, inline: true },
        { name: 'Captain', value: `<@${interaction.user.id}> (${captainRiotId})`, inline: true },
        { name: 'Roster', value: roster.join('\n') || 'N/A' }
      )
      .setFooter({ text: 'valorant.ndlesports.in' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
