const config = require("../../config.js");
const { EmbedBuilder, GuildMember } = require("discord.js");
const { query } = require('../database');

module.exports = {
    name: 'guildMemberAdd',
    async execute(member, client) {
        const guildId = member.guild.id;

        try {
            const results = await query('SELECT role_id FROM blacklist_roles WHERE guild_id = ?', [guildId]);
            const blacklistRoleIds = results.map(result => result.role_id);

            if (blacklistRoleIds.length > 0) {
                const blacklistResults = await query(
                    'SELECT * FROM blacklisted_users WHERE user_id = ? AND role_id IN (?) AND guild_id = ?',
                    [member.user.id, blacklistRoleIds, guildId]
                );

                if (blacklistResults.length > 0) {
                    const addRolesPromises = blacklistRoleIds.map(async (roleId) => {
                        const role = member.guild.roles.cache.get(roleId);
                        if (role) {
                            await member.roles.add(role);
                        } else {
                            console.error(`Role with ID ${roleId} not found in the guild.`);
                        }
                    });

                    await Promise.all(addRolesPromises);

                    setTimeout(async () => {
                        const rolesToRemove = member.roles.cache
                            .filter((role) => !blacklistRoleIds.includes(role.id))
                            .map((role) => role.id);

                        if (rolesToRemove.length > 0) {
                            await member.roles.remove(rolesToRemove);
                            console.log(`Removed roles with IDs ${rolesToRemove.join(', ')} from user: ${member.user.tag}`);
                        }

                        await member.roles.add(blacklistRoleIds);
                        console.log(`Added roles with IDs ${blacklistRoleIds.join(', ')} to user: ${member.user.tag}`);
                    }, 15000);
                }
            }
        } catch (error) {
            console.error('Error processing guild member add event:', error);
        }
    }
};