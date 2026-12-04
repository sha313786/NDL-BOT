const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ask')
    .setDescription('Ask the NDL Esports AI assistant anything')
    .addStringOption(opt =>
      opt.setName('question').setDescription('Your question for the AI').setRequired(true)
    ),

  async execute(interaction) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return interaction.reply({
        content: 'AI Chatbot is not configured yet. Please set `OPENAI_API_KEY` in Render Environment.',
        ephemeral: true,
      });
    }

    const question = interaction.options.getString('question').trim();
    await interaction.deferReply();

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are the helpful AI assistant for NDL Esports (Naadan Legacy Esports, valorant.ndlesports.in). Be concise, friendly, and helpful with Valorant, esports, and general questions.',
            },
            { role: 'user', content: question },
          ],
          max_tokens: 500,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('OpenAI API error:', res.status, errText);
        return interaction.editReply('AI service returned an error. Please check your `OPENAI_API_KEY`.');
      }

      const data = await res.json();
      const answer = data.choices?.[0]?.message?.content?.trim() || 'No response generated.';

      const embed = new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle('NDL Esports AI')
        .addFields({ name: 'Question', value: question.slice(0, 1024) })
        .setDescription(answer.slice(0, 4096))
        .setFooter({ text: 'NAADAN LEGACY ESPORTS • valorant.ndlesports.in' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('AI error:', err.message);
      await interaction.editReply('Failed to reach the AI service. Please try again later.');
    }
  },
};
