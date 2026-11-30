const config = require("../../../config.js");
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("userinfo")
        .setDescription("Displays user information.")
        .addUserOption(option => option.setName('user').setDescription('The user to get information about').setRequired(true)),
    async execute(interaction, client) {
        try {
            await interaction.deferReply({ ephemeral: false });

            const user = interaction.options.getUser("user");
            const member = interaction.options.getMember("user");

            let bannedStatus = "Not Banned";
            let banReason = "N/A";

            const bans = await interaction.guild.bans.fetch();
            const bannedUser = bans.get(user.id);
            if (bannedUser) {
                bannedStatus = "Banned";
                banReason = bannedUser.reason || "No reason provided";
            }

            const embed = new EmbedBuilder()
                .setTitle(`User Info of ${user.tag}`)
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                .setColor("Green")
                .setDescription(`
__**User Info**__
- Name: ${user.toString()}
- Tag: ${user.tag}
- ID: ${user.id}
- Bot: ${user.bot ? "✅" : "❌"}
- Banned? ${bannedStatus} for reason: ${banReason}
__**Account Info**__
- Account created: <t:${parseInt(user.createdTimestamp / 1000)}:R>
                `);

            if (member) {
                embed.addFields([
                    { name: 'Joined the server', value: `<t:${parseInt(member.joinedAt / 1000)}:R>` },
                    { name: 'Roles', value: member.roles.cache.map(r => r).join(' '), inline: true }
                ]);
            }

            embed.setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() });

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(`Error in userinfo command: ${error}`);
            await interaction.editReply("An error occurred while fetching user info. Please try again later.");
        }
    },
};