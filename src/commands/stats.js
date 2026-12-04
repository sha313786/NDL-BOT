const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View Valorant player rank and profile stats')
    .addStringOption(opt =>
      opt.setName('riot_id').setDescription('Riot ID (e.g. Player#TAG)').setRequired(true)
    )
    .addStringOption(opt =>
      opt
        .setName('region')
        .setDescription('Server region (defaults to AP)')
        .addChoices(
          { name: 'Asia Pacific (AP)', value: 'ap' },
          { name: 'Europe (EU)', value: 'eu' },
          { name: 'North America (NA)', value: 'na' },
          { name: 'Korea (KR)', value: 'kr' }
        )
        .setRequired(false)
    ),

  async execute(interaction) {
    const riotId = interaction.options.getString('riot_id').trim();
    const region = interaction.options.getString('region') || 'ap';

    const parts = riotId.split('#');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return interaction.reply({
        content: 'Please provide a valid Riot ID in `Name#TAG` format.',
        ephemeral: true,
      });
    }

    const [name, tag] = parts.map(p => encodeURIComponent(p.trim()));
    await interaction.deferReply();

    try {
      const headers = process.env.HENRIK_API_KEY
        ? { Authorization: process.env.HENRIK_API_KEY }
        : {};

      const [accRes, mmrRes] = await Promise.all([
        fetch(`https://api.henrikdev.xyz/valorant/v1/account/${name}/${tag}`, { headers }),
        fetch(`https://api.henrikdev.xyz/valorant/v2/mmr/${region}/${name}/${tag}`, { headers }),
      ]);

      if (!accRes.ok) {
        return interaction.editReply(`Could not find Valorant player **${riotId}**.`);
      }

      const accJson = await accRes.json();
      const acc = accJson.data;

      let rankText = 'Unranked';
      let rrText = 'N/A';
      let peakText = 'N/A';

      if (mmrRes.ok) {
        const mmrJson = await mmrRes.json();
        const cur = mmrJson.data?.current_data;
        const peak = mmrJson.data?.highest_rank;
        if (cur?.currenttierpatched) {
          rankText = cur.currenttierpatched;
          rrText = `${cur.ranking_in_tier ?? 0} RR`;
        }
        if (peak?.patched_tier) {
          peakText = `${peak.patched_tier} (${peak.season || ''})`;
        }
      }

      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle(`${acc.name}#${acc.tag}`)
        .setThumbnail(acc.card?.small || null)
        .addFields(
          { name: 'Current Rank', value: rankText, inline: true },
          { name: 'RR', value: rrText, inline: true },
          { name: 'Account Level', value: String(acc.account_level ?? 'N/A'), inline: true },
          { name: 'Peak Rank', value: peakText, inline: true },
          { name: 'Region', value: (acc.region || region).toUpperCase(), inline: true }
        )
        .setFooter({ text: 'NAADAN LEGACY ESPORTS • valorant.ndlesports.in' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('Stats fetch error:', err.message);
      await interaction.editReply('Failed to fetch Valorant stats right now. Please try again later.');
    }
  },
};
