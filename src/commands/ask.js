const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

let cachedSiteText = '';
let lastFetchTime = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

async function getPortalContext() {
  if (cachedSiteText && Date.now() - lastFetchTime < CACHE_TTL_MS) {
    return cachedSiteText;
  }
  try {
    const portalUrl = process.env.PORTAL_URL || 'https://valorant.ndlesports.in';
    const res = await fetch(portalUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NDLBot/1.0)' },
    });
    if (!res.ok) return cachedSiteText;
    const html = await res.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 6000);
    if (text) {
      cachedSiteText = text;
      lastFetchTime = Date.now();
    }
  } catch (err) {
    console.error('Portal fetch error:', err.message);
  }
  return cachedSiteText;
}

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
      const portalContext = await getPortalContext();
      const member = interaction.member;
      const roles = member?.roles?.cache
        ? member.roles.cache
            .filter(r => r.name !== '@everyone')
            .map(r => r.name)
            .join(', ')
        : '';
      const userContext = `Current Discord User: ${member?.displayName || interaction.user.username} (@${interaction.user.username}), Roles: ${roles || 'None'}.`;

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `You are the official AI assistant for NDL Esports (Naadan Legacy Esports — "A Legacy for Eternity").
Key facts you know:
- Official Website & Tournament Portal: https://valorant.ndlesports.in
- Event: NDL Inaugural Valorant Tournament (running late Nov 2026 – Jan 31, 2027), featuring community/semi-pro teams, team roster portal, and free-agent scouting.
- Organizers & Partners: Presented by NDL Esports, made by FiReWoLf, co-organized by SRB Studios, with casters/partners including Cronus Gaming, Deuz X Gaming, and Beema Gaming.
- Discord Bot Commands: /register (register team), /team (view teams), /schedule (match schedule), /result (match results), /portal (portal link), /livestream (YouTube & Kick live alerts), /stats (Valorant player rank & stats), /ask (AI assistant).
${userContext}
${portalContext ? `\nLive content from valorant.ndlesports.in:\n${portalContext}` : ''}
Be concise, friendly, and helpful in English or Malayalam depending on the user's language.`,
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
