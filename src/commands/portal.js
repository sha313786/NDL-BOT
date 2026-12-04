const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('portal')
    .setDescription('Get quick links to the NDL Esports Valorant Tournament portal'),

  async execute(interaction) {
    const portalUrl = process.env.PORTAL_URL || 'https://valorant.ndlesports.in';

    const embed = new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle('NDL Esports — Valorant Tournament Portal')
      .setDescription('Access brackets, team rosters, free-agent listings, and live tournament updates on the official portal.')
      .setURL(portalUrl);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Open Tournament Portal')
        .setStyle(ButtonStyle.Link)
        .setURL(portalUrl)
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  },
};
