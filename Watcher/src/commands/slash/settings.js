const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { query } = require('../../database');
const config = require("../../../config.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName('settings')
        .setDescription('Manage the bot settings')
        .addSubcommand(command =>
            command.setName('add')
                .setDescription('The blacklisted role')
                .addRoleOption(option => option.setName('role').setDescription('Role to blacklist').setRequired(true))
        )
        .addSubcommand(command =>
            command.setName('remove')
                .setDescription('Remove the blacklisted role')
                .addRoleOption(option => option.setName('role').setDescription('Role to remove from blacklist').setRequired(true))
        )
        .addSubcommand(command =>
            command.setName('view')
                .setDescription('View the current blacklist roles')
        ),
    async execute(interaction) {
        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);
        const guildId = interaction.guild.id;

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND owner_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required owner permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
            return;
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'add') {
            const role = interaction.options.getRole('role');
            const existingBlacklist = await query('SELECT * FROM blacklist_roles WHERE guild_id = ?', [guildId]);

            if (existingBlacklist.length > 0) {
                await query('UPDATE blacklist_roles SET role_id = ? WHERE guild_id = ?', [role.id, guildId]);
                const embed = new EmbedBuilder()
                    .setColor("Green")
                    .setDescription(`${role} has been updated as the blacklisted role.`)
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                await interaction.reply({ embeds: [embed], ephemeral: true });
            } else {
                await query('INSERT INTO blacklist_roles (role_id, guild_id) VALUES (?, ?)', [role.id, guildId]);
                const embed = new EmbedBuilder()
                    .setColor("Green")
                    .setDescription(`${role} has been added to the blacklist.`)
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                await interaction.reply({ embeds: [embed], ephemeral: true });
            }

        } else if (subcommand === 'remove') {
            const role = interaction.options.getRole('role');
            const existingBlacklist = await query('SELECT * FROM blacklist_roles WHERE guild_id = ? AND role_id = ?', [guildId, role.id]);

            if (existingBlacklist.length === 0) {
                const embed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**This role is not blacklisted.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                await interaction.reply({ embeds: [embed] });
                return;
            }

            await query('DELETE FROM blacklist_roles WHERE guild_id = ? AND role_id = ?', [guildId, role.id]);
            const embed = new EmbedBuilder()
                .setColor("Green")
                .setDescription(`${role} has been removed from the blacklist.`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } else if (subcommand === 'view') {
            const blacklistedRoles = await query('SELECT role_id FROM blacklist_roles WHERE guild_id = ?', [guildId]);
            if (blacklistedRoles.length === 0) {
                const embed = new EmbedBuilder()
                    .setColor("Yellow")
                    .setDescription("**No roles are currently blacklisted.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();
                await interaction.reply({ embeds: [embed] });
            } else {
                const roleNames = blacklistedRoles.map(role => `<@&${role.role_id}>`).join(', ');
                const embed = new EmbedBuilder()
                    .setColor("Blue")
                    .setDescription(`**Blacklisted role:** ${roleNames}`)
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();
                await interaction.reply({ embeds: [embed], ephemeral: true });
            }
        }
    },
};