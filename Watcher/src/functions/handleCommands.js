const config = require("../../config.js");
const { REST } = require("@discordjs/rest");
const { Routes } = require('discord-api-types/v9');

const clientId = config.clientID

module.exports = (client) => {
    /**
     * Register slash-command modules with the client and push them to Discord.
     * @param {Array<object>} commandModules - imported command modules (each with data & execute)
     */
    client.handleCommands = async (commandModules) => {
        client.commandArray = [];
        for (const commandFile of commandModules) {
            if (!commandFile || !commandFile.data || !commandFile.data.name) {
                console.error('Skipping invalid command module.');
                continue;
            }
            client.commands.set(commandFile.data.name, commandFile);
            client.commandArray.push(commandFile.data.toJSON());
        }

        const rest = new REST({
            version: '9'
        }).setToken(config.TOKEN);

        (async () => {
            try {
                await rest.put(
                    Routes.applicationCommands(clientId), {
                        body: client.commandArray
                    },
                );
                console.log(`Registered ${client.commandArray.length} slash commands with Discord.`);
            } catch (error) {
                console.error('Failed to register slash commands:', error);
            }
        })();
    };
};
