const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../../config.js');
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unrolestrip')
        .setDescription('Unrolestrip A User.')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Which User Would You Like To Unrolestrip?')
                .setRequired(true)
        ),
    async execute(interaction, client) {
        try {
            await interaction.deferReply({ ephemeral: true });
            
            const [botSettings] = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
            const themeColor = botSettings.themeColor ?? '#000000';

            const targetUser = interaction.options.getUser('user');
            const person = await interaction.guild.members.fetch(targetUser.id);
            
            const [logChannels] = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
            const logsChannel = client.channels.cache.get(logChannels.rolestrip);

            const staffRoleIds = Array.isArray(config.staffRoleIds) ? config.staffRoleIds : [];
            const hasStaffRole = staffRoleIds.some(id => interaction.member.roles.cache.has(id));
            const isGuildAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
            if (config.owners.includes(interaction.user.id) || interaction.user.id === interaction.guild.ownerId || hasStaffRole || isGuildAdmin) {
                if (person.id !== interaction.member.id) {
                    const [rolestripEntry] = await query(`SELECT * FROM rolestrips WHERE user_id = ? AND guild_id = ?`, [person.id, interaction.guild.id]);

                    if (rolestripEntry) {
                        const personRoles = rolestripEntry.roles.split(',');
                        console.log(personRoles);
                        
                        for (const roleId of personRoles) {
                            try {
                                await person.roles.add(roleId);
                            } catch (error) {
                                console.error(`Failed to add role ${roleId} to ${person.user.tag}: ${error}`);
                            }
                        }

                        await query(`DELETE FROM rolestrips WHERE user_id = ? AND guild_id = ?`, [person.id, interaction.guild.id]);

                        const embedUnrolestrip = new EmbedBuilder()
                            .setColor(themeColor)
                            .setTitle(`${person.user.tag} Has Been Unrolestripped!`)
                            .setDescription(`${person} has been unrolestripped by ${interaction.user} in ${interaction.guild.name} (${interaction.guild.id}).`)
                            .setTimestamp()
                            .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() });

                        if (logsChannel) {
                            await logsChannel.send({ embeds: [embedUnrolestrip] });
                        }
                        await interaction.editReply({ embeds: [embedUnrolestrip] });
                    } else {
                        await interaction.editReply({ content: 'This user is not in the rolestrip database for this guild!', ephemeral: true });
                    }
                } else {
                    await interaction.editReply({ content: 'You cannot rolestrip yourself!', ephemeral: true });
                }
            } else {
                await interaction.editReply({ content: 'You aren\'t authorized to use this command!', ephemeral: true });
            }
        } catch (error) {
            console.error(`Failed to execute unrolestrip command: ${error}`);
            await interaction.editReply({ content: 'An error occurred while executing the command.', ephemeral: true });
        }
    },
};