const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { loadData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('team')
    .setDescription('View registered teams or details for a specific team')
    .addStringOption(opt =>
      opt.setName('name').setDescription('Team name (leave empty to list all)').setRequired(false)
    ),

  async execute(interaction) {
    const query = interaction.options.getString('name');
    const db = loadData();

    if (!db.teams.length) {
      return interaction.reply({ content: 'No teams registered yet.', ephemeral: true });
    }

    if (!query) {
      const list = db.teams.map((t, i) => `**${i + 1}.** ${t.name} (Capt: ${t.captainRiotId})`).join('\n');
      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle(`NDL Esports — Registered Teams (${db.teams.length})`)
        .setDescription(list)
        .setFooter({ text: 'valorant.ndlesports.in' });
      return interaction.reply({ embeds: [embed] });
    }

    const team = db.teams.find(t => t.name.toLowerCase() === query.trim().toLowerCase());
    if (!team) {
      return interaction.reply({ content: `Team **${query}** not found.`, ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle(`Team: ${team.name}`)
      .addFields(
        { name: 'Captain', value: `<@${team.captainDiscordId}> (${team.captainRiotId})`, inline: true },
        { name: 'Roster', value: team.roster.join('\n') || 'N/A' }
      )
      .setFooter({ text: 'valorant.ndlesports.in' });

    await interaction.reply({ embeds: [embed] });
  },
};
