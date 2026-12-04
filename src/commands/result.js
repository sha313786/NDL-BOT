const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { loadData, saveData } = require('../data/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('result')
    .setDescription('Record and announce a match result (Admin only)')
    .addStringOption(opt => opt.setName('match_id').setDescription('Match ID from /schedule list').setRequired(true))
    .addStringOption(opt => opt.setName('winner').setDescription('Winning team name').setRequired(true))
    .addStringOption(opt => opt.setName('score').setDescription('Final score (e.g. 13-9 or 2-1)').setRequired(true)),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageEvents)) {
      return interaction.reply({ content: 'You need Manage Events permission to post results.', ephemeral: true });
    }

    const matchId = interaction.options.getString('match_id').trim();
    const winner = interaction.options.getString('winner').trim();
    const score = interaction.options.getString('score').trim();

    const db = loadData();
    const match = db.matches.find(m => m.id === matchId);
    if (!match) {
      return interaction.reply({ content: `Match **#${matchId}** not found.`, ephemeral: true });
    }

    match.status = 'completed';
    match.result = { winner, score, recordedAt: new Date().toISOString() };
    saveData(db);

    const embed = new EmbedBuilder()
      .setColor(0x00c853)
      .setTitle(`Match #${match.id} Result`)
      .setDescription(`**${match.teamA}** vs **${match.teamB}**`)
      .addFields(
        { name: 'Winner', value: `🏆 **${winner}**`, inline: true },
        { name: 'Score', value: score, inline: true }
      )
      .setFooter({ text: 'valorant.ndlesports.in' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
