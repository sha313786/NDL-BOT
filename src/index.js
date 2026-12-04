require('dotenv').config();
const fs = require('fs');
const http = require('http');
const path = require('path');
const { Client, Collection, Events, GatewayIntentBits } = require('discord.js');
const { initStore } = require('./data/store');
const { startStreamWatcher } = require('./utils/streamWatcher');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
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
});

client.on(Events.InteractionCreate, async interaction => {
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
