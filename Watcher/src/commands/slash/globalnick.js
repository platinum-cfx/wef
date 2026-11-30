const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require('../../database');
const config = require("../../../config.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("globalnick")
        .setDescription("Globally change a user's nickname")
        .addUserOption(option => option.setName("user").setDescription("The user you want to change the nickname").setRequired(true))
        .addStringOption(option => option.setName("name").setDescription("The new nickname").setRequired(true)),
    async execute(interaction, client) {
        const targetUser = interaction.options.getUser("user");
        const newNickname = interaction.options.getString("name");
        const authorMember = await interaction.guild.members.fetch(interaction.user.id);
        const guildId = interaction.guild.id; 
        
        let success = true;
        let roleCheckFailed = false;

        const isChangingOthersNickname = targetUser.id !== interaction.user.id;

        if (!isChangingOthersNickname) {
            try {
                await interaction.member.setNickname(newNickname);
                return interaction.reply({ content: `Nickname changed to "${newNickname}" for yourself.`, ephemeral: true });
            } catch (error) {
                console.error(`Error changing own nickname:`, error.message);
                return interaction.reply({ content: `Failed to change nickname for yourself.`, ephemeral: true });
            }
        }

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND globalnick_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required global nick permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
            return;
        }

        try {
            for (const guild of client.guilds.cache.values()) {
                try {
                    const targetMember = await guild.members.fetch(targetUser.id);
                    const authorHighestRole = authorMember.roles.highest.position;
                    const targetHighestRole = targetMember.roles.highest.position;

                    if (authorHighestRole < targetHighestRole) {
                        console.log(`Cannot change nickname in ${guild.name}: Author role is lower.`);
                        roleCheckFailed = true;
                        continue;
                    }

                    await targetMember.setNickname(newNickname);
                } catch (error) {
                    console.error(`Error changing nickname in ${guild.name}:`, error.message);
                    success = false;
                }
            }

            if (success) {
                return interaction.reply({ content: `Nickname changed to "${newNickname}" for ${targetUser} in all guilds possible.`, ephemeral: true });
            } else if (roleCheckFailed) {
                return interaction.reply({ content: `Failed to change nickname for ${targetUser}. Make sure their role is not higher than your highest role.`, ephemeral: true });
            } else {
                return interaction.reply({ content: `Some errors occurred while changing the nickname for ${targetUser}.`, ephemeral: true });
            }
        } catch (error) {
            console.error('Error in processing global nickname change:', error.message);
            return interaction.reply({ content: 'An error occurred while trying to change nicknames globally.', ephemeral: true });
        }
    },
};