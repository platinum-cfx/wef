const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unassignrole')
        .setDescription('Unassigns a role from a member')
        .addUserOption(option => option.setName('user').setDescription('Select a member to unassign a role from').setRequired(true))
        .addRoleOption(option => option.setName('role').setDescription('The role you want to remove from the member').setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply();

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND role_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required role permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        try {
            const member = interaction.options.getMember('user');
            const role = interaction.options.getRole('role');

            if (interaction.member.roles.highest.comparePositionTo(role) <= 0) {
                const embed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**You cannot unassign a role equal or higher than your highest role.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                return interaction.editReply({ embeds: [embed], ephemeral: true });
            }

            if (!member.roles.cache.has(role.id)) {
                const notHasEmbed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**This user doesn't have this role.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                return interaction.editReply({ embeds: [notHasEmbed], ephemeral: true });
            }

            await member.roles.remove(role).catch(error => {
                console.error('Error removing role:', error);
                const errorEmbed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**Error: Failed to remove the role.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();
                return interaction.editReply({ embeds: [errorEmbed], ephemeral: true });
            });

            const embed = new EmbedBuilder()
                .setColor("Green")
                .setTitle("Role Unassigned")
                .setDescription(`${role} has been unassigned from ${member}`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error('Error:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**An error occurred while executing the command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            await interaction.editReply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};