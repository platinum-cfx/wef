const config = require("../../../config.js");
const { SlashCommandBuilder } = require("discord.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('permission')
        .setDescription('Permissions Editor')
        .addStringOption(option =>
            option.setName('choices')
                .setDescription('...')
                .setRequired(true)
                .addChoices(
                    { name: 'Add', value: 'add' },
                    { name: 'Remove', value: 'remove' },
                ))
        .addStringOption(option =>
            option.setName("triggers")
                .setDescription("...")
                .setRequired(true)
                .addChoices(
                    { name: 'Role Permissions', value: 'role' },
                    { name: 'Mod Permissions', value: 'mod' },
                    { name: 'Unrolestrip Permissions', value: 'unrolestrip' },
                    { name: 'Rolestrip Permissions', value: 'rolestrip' },
                    { name: 'Unblacklist Permissions', value: 'unblacklist' },
                    { name: 'Blacklist Permissions', value: 'blacklist' },
                    { name: 'Unban Permissions', value: 'ban' },
                    { name: 'Ban Permissions', value: 'unban' },
                    { name: 'Globalkick Permissions', value: 'globalkick' },
                    { name: 'Globalnick Permissions', value: 'globalnick' },
                    { name: 'Globalunban Permissions', value: 'globalunban' },
                    { name: 'Globalban Permissions', value: 'globalban' },
                    { name: 'Owner Permissions', value: 'owner' }
                ))
        .addRoleOption(option =>
            option.setName('role')
                .setDescription('...')),
    async execute(interaction) {
        const role = interaction.options.getRole('role');
        const guildId = interaction.guild.id;
        const roleId = role ? role.id : null;
        const operation = interaction.options.getString('choices');
        const trigger = interaction.options.getString('triggers');
        const authorizedUserIds = config.authorizedUserIds;

        if (!authorizedUserIds.includes(interaction.user.id) && interaction.user.id !== interaction.guild.ownerId) {
            return interaction.reply({ content: 'Only authorized users or the owner of this guild can use this command.', ephemeral: true });
        }

        let permissionToGrant = '';
        switch (trigger) {
            case 'role': permissionToGrant = 'role_permissions'; break;
            case 'mod': permissionToGrant = 'mod_permissions'; break;
            case 'rolestrip': permissionToGrant = 'rolestrip_permissions'; break;
            case 'unrolestrip': permissionToGrant = 'unrolestrip_permissions'; break;
            case 'blacklist': permissionToGrant = 'blacklist_permissions'; break;
            case 'unblacklist': permissionToGrant = 'unblacklist_permissions'; break;
            case 'ban': permissionToGrant = 'ban_permissions'; break;
            case 'unban': permissionToGrant = 'unban_permissions'; break;
            case 'globalkick': permissionToGrant = 'globalkick_permissions'; break;
            case 'globalnick': permissionToGrant = 'globalnick_permissions'; break;
            case 'globalunban': permissionToGrant = 'globalunban_permissions'; break;
            case 'globalban': permissionToGrant = 'globalban_permissions'; break;
            case 'owner': permissionToGrant = 'owner_permissions'; break;
            default: return interaction.reply({ content: 'Invalid permission trigger selected.', ephemeral: true });
        }

        if (!permissionToGrant) {
            return interaction.reply({ content: 'Invalid permission trigger selected.', ephemeral: true });
        }

        switch (operation) {
            case 'add':
                if (!roleId) {
                    return interaction.reply({ content: 'Invalid user or role provided.', ephemeral: true });
                }

                const queryParameters = [guildId, roleId];
                const whereClause = 'guild_id = ? AND role_id = ?';

                try {
                    const [selectResults] = await query(`SELECT COUNT(*) AS count FROM permissions WHERE ${whereClause}`, queryParameters);
                    const { count } = selectResults[0] || { count: 0 };

                    if (count > 0) {
                        await query(`UPDATE permissions SET ${permissionToGrant} = true WHERE ${whereClause}`, queryParameters);
                        return interaction.reply({ content: `Permissions Updated`, ephemeral: true });
                    } else {
                        const permissions = {
                            mod_permissions: false,
                            role_permissions: false,
                            rolestrip_permissions: false,
                            unrolestrip_permissions: false,
                            blacklist_permissions: false,
                            unblacklist_permissions: false,
                            ban_permissions: false,
                            unban_permissions: false,
                            globalkick_permissions: false,
                            globalnick_permissions: false,
                            globalunban_permissions: false,
                            globalban_permissions: false,
                            owner_permissions: false,
                        };

                        permissions[permissionToGrant] = true;

                        await query(`INSERT INTO permissions (guild_id, role_id, mod_permissions, role_permissions, rolestrip_permissions, unrolestrip_permissions, unblacklist_permissions, blacklist_permissions, unban_permissions, ban_permissions, globalkick_permissions, globalnick_permissions, globalunban_permissions, globalban_permissions, owner_permissions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                            [guildId, roleId, ...Object.values(permissions)]);
                        return interaction.reply({ content: `Permissions Granted`, ephemeral: true });
                    }
                } catch (error) {
                    console.error('Error processing add operation:', error);
                    return interaction.reply({ content: 'Failed to grant permissions. Please try again later.', ephemeral: true });
                }

            case 'remove':
                try {
                    const result = await query(`UPDATE permissions SET ${permissionToGrant} = false WHERE guild_id = ?${roleId ? ' AND role_id = ?' : ''}`, [guildId, roleId].filter(Boolean));
                    if (result.affectedRows > 0) {
                        return interaction.reply({ content: `Permissions Removed`, ephemeral: true });
                    } else {
                        return interaction.reply({ content: 'No permissions were found to remove.', ephemeral: true });
                    }
                } catch (updateErr) {
                    console.error('Error updating data:', updateErr);
                    return interaction.reply({ content: 'Failed to remove permissions. Please try again later.', ephemeral: true });
                }

            default:
                return interaction.reply({ content: 'Invalid operation selected.', ephemeral: true });
        }
    },
};