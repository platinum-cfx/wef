const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../../config.js');
const { query } = require('../../database');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('rolestrip')
		.setDescription('Rolestrip A User.')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Which User Would You Like To Rolestrip?')
                .setRequired(true)
        ),
	async execute(interaction, client) {
        try {
            const [botSettings] = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
            const themeColor = botSettings.themeColor ?? '#000000';

            const targetUser = interaction.options.getUser('user');
            const person = await interaction.guild.members.fetch(targetUser.id);

            const [logChannels] = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
            const logsChannel = client.channels.cache.get(logChannels.rolestrip);
            const guildForThis = await client.guilds.fetch(botSettings.guildID);
            const memberForThis = await guildForThis.members.fetch(interaction.user.id);

            if (
                memberForThis.roles.cache.has('1184926862552617070') ||
                memberForThis.roles.cache.has('1184926862506467521') ||
                memberForThis.roles.cache.has('1198405846409949215') ||
                memberForThis.roles.cache.has('1184926862552617073') ||
                memberForThis.roles.cache.has('1184926862552617079') ||
                memberForThis.roles.cache.has('1184926862581956698') ||
                interaction.member.permissions.has(PermissionFlagsBits.Administrator)
            ) {
                const highestMemberRole = interaction.member.roles.highest;
                const highestTargetUserRole = person.roles.highest;

                if (highestTargetUserRole.comparePositionTo(highestMemberRole) > 0) {
                    return interaction.reply({ content: 'You cannot rolestrip a user with a higher role than yours!', ephemeral: true });
                }

                if (person.id !== interaction.member.id) {
                    const [rolestripEntry] = await query(`SELECT * FROM rolestrips WHERE user_id = ? AND guild_id = ?`, [person.id, interaction.guild.id]);

                    if (!rolestripEntry) {
                        const personRoles = person.roles.cache
                            .filter(role => role.id !== interaction.guild.id && role.id !== '1190016811920531506')
                            .map(role => role.id);

                        await query(`INSERT INTO rolestrips (user_id, roles, guild_id) VALUES (?, ?, ?)`, [person.id, personRoles.join(","), interaction.guild.id]);
                        
                        await person.roles.set([]);
                        const embedRoleStrip = new EmbedBuilder()
                            .setColor(themeColor)
                            .setTitle(`${person.user.tag} Has Been Rolestripped!`)
                            .setDescription(`${person} has been rolestripped by ${interaction.user} in ${interaction.guild.name} (${interaction.guild.id}).`)
                            .setTimestamp()
                            .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() });

                        await interaction.reply({ embeds: [embedRoleStrip] });

                        if (logsChannel) {
                            await logsChannel.send({ embeds: [embedRoleStrip] });
                        }
                    } else {
                        return interaction.reply({ content: 'This user is already in the rolestrip database!', ephemeral: true });
                    }
                } else {
                    return interaction.reply({ content: 'You cannot rolestrip yourself!', ephemeral: true });
                }
            } else {
                return interaction.reply({ content: 'You aren\'t authorized to use this command!', ephemeral: true });
            }
        } catch (error) {
            console.error('Error executing rolestrip command:', error);
            interaction.reply({ content: 'An error occurred while executing this command.', ephemeral: true });
        }
    },
};