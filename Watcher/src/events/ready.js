const config = require("../../config.js");
const { ActivityType } = require("discord.js");
const cfx = require("cfx-api");

module.exports = {
    name: 'ready',
    once: true,
    async execute(client) {
        async function pickPresence() {
            let playerCount = 0;
            try {
                const server = await cfx.fetchServer("bmjebd");
                if (server && server.players) {
                    playerCount = server.players.length || 0;
                }
            } catch (error) {
                console.error('Failed to fetch player count:', error);
            }

            try {
                await client.user.setPresence({
                    activities: [{
                        name: `[${playerCount}/84] on San Andreas State Roleplay`,
                        type: ActivityType.Watching,
                    }],
                    status: 'online',
                });
            } catch (error) {
                console.error('Failed to set presence:', error);
            }
        }

        pickPresence();

        setInterval(pickPresence, 15000);
    },
};