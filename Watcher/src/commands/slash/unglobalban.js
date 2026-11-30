const config = require("../../../config.js");
const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("unglobalban")
        .setDescription("Unban a user from all servers globally.")
        .addUserOption(option => option.setName("user").setDescription("The user to unban globally").setRequired(true)),
    
    async execute(interaction, client) {
        await interaction.deferReply();

        const user = interaction.options.getUser("user");
        const userWhoRanCommand = interaction.user;

        if (!user) {
            return interaction.editReply({ content: "Please mention the user you want to unban globally.", ephemeral: true });
        }

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        let permissions;
        try {
            permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND globalunban_permissions = 1', [interaction.guild.id, roleIds]);
        } catch (error) {
            console.error("Error retrieving permissions:", error);
            return interaction.editReply({ content: "An error occurred while checking permissions." });
        }

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            return interaction.editReply({ embeds: [embed] });
        }

        let targetUser;
        try {
            targetUser = await client.users.fetch(user.id);
        } catch (error) {
            console.error("Error fetching user:", error);
            return interaction.editReply({ content: "**User not found.**", ephemeral: true });
        }

        const unbannedGuilds = [];
        try {
            await client.guilds.fetch();
            for (const guild of client.guilds.cache.values()) {
                try {
                    await guild.members.unban(targetUser.id);
                    console.log(`Successfully unbanned ${targetUser.tag} from ${guild.name}.`);
                    unbannedGuilds.push(guild.name);
                } catch (unbanErr) {
                    if (unbanErr.code !== 10026) {
                        console.error(`Failed to unban ${targetUser.tag} from ${guild.name}:`, unbanErr);
                    }
                }
            }
        } catch (error) {
            console.error("Error fetching guilds or unbanning:", error);
            return interaction.editReply({ content: "An error occurred while attempting to unban the user." });
        }

        let globalBanResults;
        try {
            globalBanResults = await query("SELECT * FROM globalbans WHERE userid = ?", [targetUser.id]);
            if (globalBanResults.length > 0) {
                await query("DELETE FROM globalbans WHERE userid = ?", [targetUser.id]);
            }
        } catch (error) {
            console.error("Error checking or deleting global ban status:", error);
            return interaction.editReply({ content: "An error occurred while updating the global ban status." });
        }

        const embed = new EmbedBuilder()
            .setColor("Green")
            .setTitle("Globally Unbanned")
            .setDescription(`${targetUser} has been successfully unbanned globally.`)
            .addFields(
                { name: 'Username:', value: `${targetUser.username}`, inline: true },
                { name: 'User ID:', value: `${user.id}`, inline: true },
                { name: 'Staff Member:', value: `${userWhoRanCommand}`, inline: true }
            )
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
    },
};