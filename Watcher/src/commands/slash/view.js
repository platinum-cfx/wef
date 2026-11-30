const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('view')
        .setDescription('View various information about the server')
        .addSubcommand(command =>
            command.setName('permissions')
                .setDescription('View this guild\'s permissions for a specific role')
                .addRoleOption(option =>
                    option.setName('role')
                        .setDescription('The role to view permissions for')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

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
            switch (subcommand) {
                case 'permissions': {
                    const role = interaction.options.getRole('role');
                    const roleId = role.id;

                    const rolePermissions = await query(
                        'SELECT * FROM permissions WHERE guild_id = ? AND role_id = ?',
                        [guildId, roleId]
                    );

                    if (!Array.isArray(rolePermissions) || rolePermissions.length === 0) {
                        const embed = new EmbedBuilder()
                            .setColor("Red")
                            .setDescription(`**No permissions found for the role <@&${roleId}> in this guild.**`)
                            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                            .setTimestamp();
                        return interaction.reply({ embeds: [embed], ephemeral: true });
                    }

                    const embeds = [];
                    let currentEmbed = new EmbedBuilder()
                        .setColor("Blue")
                        .setTitle(`Permissions for role: ${role.name}`)
                        .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                        .setTimestamp()
                        .addFields([]); 

                    for (const permission of rolePermissions) {
                        for (const [key, value] of Object.entries(permission)) {
                            if (!['id', 'guild_id', 'role_id'].includes(key)) {
                                if (currentEmbed.data.fields.length >= 25) {
                                    embeds.push(currentEmbed);
                                    currentEmbed = new EmbedBuilder()
                                        .setColor("Blue")
                                        .setTitle(`Permissions for role: ${role.name} (continued)`)
                                        .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                                        .setTimestamp()
                                        .addFields([]); 
                                }
                                currentEmbed.addFields([{ name: key, value: value ? 'True' : 'False', inline: true }]);
                            }
                        }
                    }

                    if (currentEmbed.data.fields.length > 0) {
                        embeds.push(currentEmbed);
                    }

                    return interaction.reply({ embeds: embeds });
                }

                default:
                    await interaction.reply({ content: 'Invalid subcommand.', ephemeral: true });
            }
        } catch (error) {
            console.error('Error executing command:', error);
            return interaction.reply({
                content: 'An error occurred while processing your command.',
                ephemeral: true
            });
        }
    },
};