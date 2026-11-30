const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('user')
        .setDescription('...')
        .addSubcommand(command =>
            command.setName('warn')
                .setDescription('Warn a user')
                .addUserOption(option => option.setName('user').setDescription('The user you want to warn').setRequired(true))
                .addStringOption(option => option.setName('reason').setDescription('The reason for warning the user').setRequired(false))
        )
        .addSubcommand(command =>
            command.setName('unwarn')
                .setDescription('Remove a user\'s warn')
                .addUserOption(option => option.setName('user').setDescription('The user you want to remove the warn from').setRequired(true))
        )
        .addSubcommand(command =>
            command.setName('check')
                .setDescription('Check a user\'s warnings')
                .addUserOption(option => option.setName('user').setDescription('The user whose warnings you want to check').setRequired(true))
        ),
        
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;
        const userWhoRanCommand = interaction.user;

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND mod_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required mod permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
            return;
        }

        try {
            switch (subcommand) {
                case 'warn':
                    const target = interaction.options.getUser('user');
                    const reason = interaction.options.getString('reason') || "No reason given";
                    const userTag = `${target.username}#${target.discriminator}`;

                    const insertQuery = 'INSERT INTO warnings (guild_id, user_id, user_tag, executer_id, executer_tag, reason) VALUES (?, ?, ?, ?, ?, ?)';
                    const insertValues = [guildId, target.id, userTag, userWhoRanCommand.id, `${userWhoRanCommand.username}#${userWhoRanCommand.discriminator}`, reason];

                    await query(insertQuery, insertValues).catch(insertErr => {
                        console.error('Error executing insert query:', insertErr);
                        return interaction.reply({
                            content: 'An error occurred while inserting the warning. Please try again later.',
                            ephemeral: true,
                        });
                    });

                    const embed = new EmbedBuilder()
                        .setColor("Green")
                        .setTitle("User Warned")
                        .setDescription(`${target} has been **Warned** \nReason: ${reason}`)
                        .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                        .setTimestamp();

                    await interaction.reply({ embeds: [embed] });

                break;

                case 'unwarn':
                    const unwarnedUser = interaction.options.getUser('user');

                    await query(
                        'DELETE FROM warnings WHERE guild_id = ? AND user_id = ?',
                        [guildId, unwarnedUser.id]
                    ).catch(deleteErr => {
                        console.error('Error deleting warning:', deleteErr);
                        return interaction.reply({
                            content: 'An error occurred while deleting the warning. Please try again later.',
                            ephemeral: true,
                        });
                    });

                    const unwarnedEmbed = new EmbedBuilder()
                        .setColor("Green")
                        .setTitle("User Unwarned")
                        .setDescription(`All warnings have been cleared from ${unwarnedUser}.`)
                        .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                        .setTimestamp();

                    interaction.reply({ embeds: [unwarnedEmbed] });

                break;

                case 'check':
                    const userToCheck = interaction.options.getUser('user');

                    const results = await query(
                        'SELECT * FROM warnings WHERE guild_id = ? AND user_id = ?',
                        [guildId, userToCheck.id]
                    ).catch(selectErr => {
                        console.error('Error fetching warnings:', selectErr);
                        return interaction.reply({
                            content: 'An error occurred while checking the user\'s warnings. Please try again later.',
                            ephemeral: true,
                        });
                    });

                    if (results.length > 0) {
                        const checkEmbed = new EmbedBuilder()
                            .setColor("Green")
                            .setTitle(`Warnings for ${userToCheck.tag}`)
                            .setDescription(`User has ${results.length} warnings:`)
                            .addFields(
                                results.map((result, index) => ({
                                    name: `Warning ${index + 1}:`,
                                    value: `Reason: ${result.reason}\nBy: <@${result.executer_id}>`
                                }))
                            )
                            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                            .setTimestamp();

                        interaction.reply({ embeds: [checkEmbed] });
                    } else {
                        interaction.reply({
                            content: `The user ${userToCheck} has no warnings.`,
                            ephemeral: true,
                        });
                    }
                    
                break;

                default:
                    await interaction.reply('Invalid subcommand.');
            }
        } catch (error) {
            console.error('Error:', error);
            return interaction.reply({
                content: 'An unexpected error occurred. Please try again later.',
                ephemeral: true,
            });
        }
    },
};