const config = require("../../config.js");
const { REST } = require("@discordjs/rest");
const { Routes } = require('discord-api-types/v9');
const fs = require('fs');

const clientId = config.clientID

module.exports = (client) => {
    client.handleCommands = async (commandFolders, path) => {
        client.commandArray = [];
        for (folder of commandFolders) {
            const commandFiles = fs.readdirSync(`${path}/${folder}`);
            for (const file of commandFiles) {
                const commandFile = require(`../commands/${folder}/${file}`);

                const properties = { folder, ...commandFile };
                client.commands.set(commandFile.data.name, properties);
                client.commandArray.push(commandFile.data.toJSON());
            }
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

            } catch (error) {
                console.error(error);
            }
        })();
    };
};