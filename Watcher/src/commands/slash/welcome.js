const config = require("../../../config.js");
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('welcome')
        .setDescription(`Manage the welcome system`)
        .addSubcommand(command => command
            .setName('setup')
            .setDescription(`Setup your welcome message`)
            .addChannelOption(option => option
                .setName('channel')
                .setDescription(`The channel for your welcome message`)
                .setRequired(true)
            )
            .addStringOption(option => option
                .setName('message')
                .setDescription('Use ${mention} to ping the member joining, and ${tag} to put in their username')
                .setRequired(true)
            )
            .addRoleOption(option => option
                .setName('role')
                .setDescription(`The role to assign to new members`)
                .setRequired(false)
            )
            .addStringOption(option => option
                .setName('image')
                .setDescription(`The Image in the embed`)
                .setRequired(false)
            )
        )
        .addSubcommand(command => command
            .setName('disable')
            .setDescription(`Disable your welcome message`)
        ),
    async execute(interaction) {
        const { options, guild } = interaction;
        const guildId = guild.id;
        const image = options.getString("image");

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND owner_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("You do not have the required owner permissions to use this command.")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
            return;
        }

        try {
            const subcommand = interaction.options.getSubcommand();

            switch (subcommand) {
                case 'setup': {
                    const existingData = await query(`SELECT * FROM WelcomeSystem WHERE GuildID = ?`, [guildId]);

                    if (existingData.length > 0) {
                        return interaction.reply({ content: `There is already a welcome system set up for this server`, ephemeral: true });
                    }

                    const channel = options.getChannel('channel');
                    const message = options.getString('message');
                    const role = options.getRole('role');

                    await query(`INSERT INTO WelcomeSystem (GuildID, ChannelID, Message, AssignedRoleID, Image) VALUES (?, ?, ?, ?, ?)`, [
                        guildId,
                        channel.id,
                        message,
                        role ? role.id : null,
                        image
                    ]);

                    const embed = new EmbedBuilder()
                        .setColor("Green")
                        .setDescription(`Your welcome message has been created. When a member joins, the message \`${message}\` will be sent in ${channel}`);

                    await interaction.reply({ embeds: [embed], ephemeral: true });
                    break;
                }

                case 'disable': {
                    const existingData2 = await query(`SELECT * FROM WelcomeSystem WHERE GuildID = ?`, [guildId]);

                    if (existingData2.length === 0) {
                        return interaction.reply({ content: `It looks like there is no welcome message set up for this server yet`, ephemeral: true });
                    }

                    await query(`DELETE FROM WelcomeSystem WHERE GuildID = ?`, [guildId]);

                    const embed = new EmbedBuilder()
                        .setColor("Red")
                        .setDescription(`Your welcome message is now disabled and will no longer be sent`);

                    await interaction.reply({ embeds: [embed], ephemeral: true });
                    break;
                }

                default:
                    await interaction.reply({ content: 'Invalid subcommand.', ephemeral: true });
                    break;
            }
        } catch (error) {
            console.error('Error executing welcome command:', error);
            await interaction.reply({ content: 'An error occurred while processing the command.', ephemeral: true });
        }
    }
};