const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

const LOGGING_CHANNEL_ID = config.blacklistLoggingChannelId;
const BYPASS_ROLE_ID = config.bypassRoleId;

const cooldowns = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist')
        .setDescription('Blacklist a user')
        .addUserOption(option => option.setName('user').setDescription('The user you want to blacklist').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('The reason for the blacklist').setRequired(true)),
    
    async execute(interaction) {
        const userToBlacklist = interaction.options.getUser('user');
        const guildId = interaction.guild.id;
        const reason = interaction.options.getString('reason');

        await interaction.deferReply();

        const COOLDOWN_PERIOD = config.cooldownPeriod * 60 * 1000; 

        if (!interaction.member.roles.cache.has(BYPASS_ROLE_ID)) {
            if (cooldowns.has(interaction.user.id)) {
                const expirationTime = cooldowns.get(interaction.user.id) + COOLDOWN_PERIOD;
                if (Date.now() < expirationTime) {
                    const timeLeft = (expirationTime - Date.now()) / 1000;

                    const cooldownEmbed = new EmbedBuilder()
                        .setColor("Red")
                        .setDescription(`You are currently on blacklist cooldown. Please wait ${Math.ceil(timeLeft)} seconds.`);

                    return interaction.editReply({ embeds: [cooldownEmbed] });
                }
            }
        }

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND blacklist_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required blacklist permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        try {
            const targetUserRolePosition = interaction.guild.members.cache.get(userToBlacklist.id)?.roles.highest.position;
            const requestUserRolePosition = interaction.member.roles.highest.position;

            if (targetUserRolePosition && targetUserRolePosition >= requestUserRolePosition) {
                const embed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**You can't blacklist that user because they have the same/higher role than you.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });
                return;
            }

            const blacklistRoles = await query('SELECT role_id FROM blacklist_roles WHERE guild_id = ?', [guildId]);

            if (blacklistRoles.length === 0) {
                await interaction.editReply({ content: 'No blacklist role found in the database. Please set a role for blacklisting using /config.' });
                return;
            }

            const blacklistRoleId = blacklistRoles[0].role_id;

            const memberToBlacklist = interaction.guild.members.cache.get(userToBlacklist.id) || await interaction.guild.members.fetch(userToBlacklist.id);
            if (!memberToBlacklist) {
                await interaction.editReply({ content: 'The specified user is not a member of this server.' });
                return;
            }

            const otherRoles = memberToBlacklist.roles.cache.filter(role => role.id !== blacklistRoleId).map(role => role.id);
            await memberToBlacklist.roles.remove(otherRoles);
            await memberToBlacklist.roles.add(blacklistRoleId);

            await query('INSERT INTO blacklisted_users (user_id, role_id, guild_id) VALUES (?, ?, ?)', [userToBlacklist.id, blacklistRoleId, guildId]);

            const blacklistEmbed = new EmbedBuilder()
                .setColor("Red")
                .setTitle("User Blacklisted")
                .setDescription(`${userToBlacklist} has been blacklisted.`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [blacklistEmbed] });

            const loggingChannel = interaction.guild.channels.cache.get(LOGGING_CHANNEL_ID);
            if (loggingChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor("Red")
                    .setTitle("User Blacklisted")
                    .setDescription(`${userToBlacklist.tag} (${userToBlacklist.id}) has been blacklisted`)
                    .addFields(
                        { name: 'Blacklisted by', value: `${interaction.user}` },
                        { name: 'Reason', value: `${reason}` },
                    )
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                loggingChannel.send({ content: `${interaction.user}`, embeds: [logEmbed] })
                    .catch(error => console.error('Error logging blacklist:', error));
            }

            cooldowns.set(interaction.user.id, Date.now());
            setTimeout(() => cooldowns.delete(interaction.user.id), COOLDOWN_PERIOD);

        } catch (error) {
            console.error('Error:', error);

            const errorEmbed = new EmbedBuilder()
                .setColor("Red")
                .setDescription('An error occurred while using this command.')
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            if (interaction.replied || interaction.deferred) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ embeds: [errorEmbed] });
            }
        }
    }
};