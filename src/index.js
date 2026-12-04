require('dotenv').config();
const fs = require('fs');
const http = require('http');
const path = require('path');
const { Client, Collection, EmbedBuilder, Events, GatewayIntentBits } = require('discord.js');
const { initStore, loadData, saveData } = require('./data/store');
const { startStreamWatcher } = require('./utils/streamWatcher');
const { askGemini } = require('./commands/ask');
const { buildCheckinMessage } = require('./commands/checkin');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if ('data' in command && 'execute' in command) {
    client.commands.set(command.data.name, command);
  }
}

client.once(Events.ClientReady, readyClient => {
  console.log(`NDL Esports Bot online as ${readyClient.user.tag}`);
  startStreamWatcher(readyClient);

  setInterval(async () => {
    const db = loadData();
    if (!db.checkinChannelId || !db.matches?.length) return;
    const now = Date.now();
    const FIFTEEN_MIN_MS = 15 * 60 * 1000;

    const due = db.matches.filter(m => {
      if (m.status !== 'scheduled' || m.checkinPosted) return false;
      const matchMs = Date.parse(m.time);
      if (Number.isNaN(matchMs)) return true;
      return matchMs - FIFTEEN_MIN_MS <= now;
    });
    if (!due.length) return;

    const channel = await readyClient.channels.fetch(db.checkinChannelId).catch(() => null);
    if (!channel) return;

    for (const match of due) {
      await channel.send(buildCheckinMessage(match)).catch(() => null);
      match.checkinPosted = true;
    }
    saveData(db);
  }, 60 * 1000);
});

client.on(Events.InteractionCreate, async interaction => {
  if (interaction.isButton() && interaction.customId.startsWith('checkin_')) {
    const matchId = interaction.customId.replace('checkin_', '');
    const db = loadData();
    const match = db.matches.find(m => m.id === matchId);
    if (!match) {
      return interaction.reply({ content: 'Match not found.', ephemeral: true });
    }
    if (!match.checkedIn) match.checkedIn = [];
    const userTag = `<@${interaction.user.id}>`;
    if (match.checkedIn.includes(userTag)) {
      return interaction.reply({ content: 'You are already checked in!', ephemeral: true });
    }
    match.checkedIn.push(userTag);
    saveData(db);

    const embed = EmbedBuilder.from(interaction.message.embeds[0]).setFields({
      name: 'Checked In',
      value: match.checkedIn.join('\n'),
    });
    await interaction.update({ embeds: [embed] });
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Error executing /${interaction.commandName}:`, error);
    const reply = { content: 'There was an error executing this command.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(reply);
    } else {
      await interaction.reply(reply);
    }
  }
});

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
  const db = loadData();
  const isAiChannel = db.aiChannelId && message.channel.id === db.aiChannelId;
  const isMentioned = message.mentions.has(client.user);

  if (!isAiChannel && !isMentioned) return;
  if (!process.env.GEMINI_API_KEY) return;

  const question = message.content.replace(/<@!?\d+>/g, '').trim();
  if (!question) return;

  try {
    await message.channel.sendTyping();
    const answer = await askGemini(question, message.member, message.author);
    await message.reply(answer.slice(0, 2000));
  } catch (err) {
    console.error('AI message error:', err.message);
  }
});

(async () => {
  await initStore();
  await client.login(process.env.DISCORD_TOKEN);
})();

const port = process.env.PORT || 3000;
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('NDL Esports Bot is running');
  })
  .listen(port, () => {
    console.log(`Health check server listening on port ${port}`);
  });
