const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unblacklist')
        .setDescription('Unblacklist a user')
        .addUserOption(option => option.setName('user').setDescription('The user you want to unblacklist').setRequired(true)),
    
    async execute(interaction) {
        await interaction.deferReply();
        const guildId = interaction.guild.id;

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND unblacklist_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("You do not have the required unblacklist permissions to use this command.")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        try {
            const user = interaction.options.getUser('user');
            const guild = interaction.guild;
            const guildId = guild.id;

            const blacklistResults = await query(
                'SELECT role_id FROM blacklist_roles WHERE guild_id = ?',
                [guildId]
            );

            const blacklistRoleIds = blacklistResults.map(result => result.role_id);

            if (blacklistRoleIds.length === 0) {
                return interaction.editReply({ content: 'No blacklist role found in the database. Please set a role for blacklisting using /settings.', ephemeral: true });
            }

            const blacklistRoleId = blacklistRoleIds[0];

            const memberToUnblacklist = guild.members.cache.get(user.id) || await guild.members.fetch(user.id);
            if (!memberToUnblacklist) {
                return interaction.editReply({ content: 'The specified user is not a member of this server.', ephemeral: true });
            }

            if (!memberToUnblacklist.roles.cache.has(blacklistRoleId)) {
                return interaction.editReply({ content: 'The specified user is not blacklisted.', ephemeral: true });
            }

            await memberToUnblacklist.roles.remove(blacklistRoleId);
            if (config.blacklistStripRoleId) { await memberToUnblacklist.roles.add(config.blacklistStripRoleId).catch(() => {}); }

            await query(
                'DELETE FROM blacklisted_users WHERE user_id = ? AND role_id = ? AND guild_id = ?',
                [user.id, blacklistRoleId, guildId]
            );

            const unblacklistEmbed = new EmbedBuilder()
                .setColor("Green")
                .setTitle("User Unblacklisted")
                .setDescription(`${user} has been unblacklisted.`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [unblacklistEmbed] });

        } catch (error) {
            console.error('Error:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("An error occurred while using this command.")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [errorEmbed], ephemeral: true });
        }
    },
};