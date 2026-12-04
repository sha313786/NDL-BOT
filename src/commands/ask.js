const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ask')
    .setDescription('Ask the NDL Esports AI assistant anything')
    .addStringOption(opt =>
      opt.setName('question').setDescription('Your question for the AI').setRequired(true)
    ),

  async execute(interaction) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return interaction.reply({
        content: 'AI Chatbot is not configured yet. Please set `GEMINI_API_KEY` in Render Environment.',
        ephemeral: true,
      });
    }

    const question = interaction.options.getString('question').trim();
    await interaction.deferReply();

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'You are the helpful AI assistant for NDL Esports (Naadan Legacy Esports, valorant.ndlesports.in). Be concise, friendly, and helpful with Valorant, esports, and general questions.',
              },
            ],
          },
          contents: [{ role: 'user', parts: [{ text: question }] }],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('Gemini API error:', res.status, errText);
        return interaction.editReply('AI service returned an error. Please check your `GEMINI_API_KEY`.');
      }

      const data = await res.json();
      const answer =
        data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'No response generated.';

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
