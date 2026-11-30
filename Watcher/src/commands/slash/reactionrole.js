const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reactionrole')
        .setDescription('Manage reaction roles for your server.')
        .addSubcommand(subcommand =>
            subcommand.setName('add')
                .setDescription('Add a role to the reaction role system')
                .addStringOption(option =>
                    option.setName('label')
                        .setDescription('The label to display')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('description')
                        .setDescription('The description to display')
                        .setRequired(true))
                .addRoleOption(option =>
                    option.setName('role')
                        .setDescription('The role to assign')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('emoji')
                        .setDescription('The emoji to display')
                        .setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand.setName('remove')
                .setDescription('Remove a role from the reaction role system')
                .addRoleOption(option =>
                    option.setName('roletoremove')
                        .setDescription('The role to remove')
                        .setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand.setName('send')
                .setDescription('Send the reaction role menu')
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
                .setDescription("**You do not have the required owner permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
            return;
        }

        switch (subcommand) {
            case 'add':
                const label = interaction.options.getString('label');
                const description = interaction.options.getString('description');
                const role = interaction.options.getRole('role');
                const emoji = interaction.options.getString('emoji');

                const roleCheckQuery = 'SELECT * FROM reaction_roles WHERE guild_id = ? AND role_id = ?';
                const roleExists = await new Promise((resolve, reject) => {
                    query(roleCheckQuery, [guildId, role.id], (err, results) => {
                        if (err) {
                            console.error('Error checking role:', err);
                            return reject(err);
                        }
                        resolve(results.length > 0);
                    });
                });

                if (roleExists) {
                    return await interaction.reply({ content: `Role ${role} is already part of the reaction role system.`, ephemeral: true });
                }

                const labelCheckQuery = 'SELECT * FROM reaction_roles WHERE guild_id = ? AND label = ?';
                const labelExists = await new Promise((resolve, reject) => {
                    query(labelCheckQuery, [guildId, label], (err, results) => {
                        if (err) {
                            console.error('Error checking label:', err);
                            return reject(err);
                        }
                        resolve(results.length > 0);
                    });
                });

                if (labelExists) {
                    return await interaction.reply({ content: `Label "${label}" is already used in the reaction role system.`, ephemeral: true });
                }

                const insertQuery = 'INSERT INTO reaction_roles (guild_id, role_id, label, description, emoji) VALUES (?, ?, ?, ?, ?)';
                await new Promise((resolve, reject) => {
                    query(insertQuery, [guildId, role.id, label, description, emoji], (err) => {
                        if (err) {
                            console.error('Error inserting data:', err);
                            return reject(err);
                        }
                        resolve();
                    });
                });

                await interaction.reply({ content: `Role ${role} added to the reaction role system.`, ephemeral: true });
                break;

            case 'remove':
                const roleToRemove = interaction.options.getRole('roletoremove');

                const removeQuery = 'DELETE FROM reaction_roles WHERE guild_id = ? AND role_id = ?';
                await new Promise((resolve, reject) => {
                    query(removeQuery, [guildId, roleToRemove.id], (err) => {
                        if (err) {
                            console.error('Error removing data:', err);
                            return reject(err);
                        }
                        resolve();
                    });
                });

                await interaction.reply({ content: `Role ${roleToRemove} removed from the reaction role system.`, ephemeral: true });
                break;

            case 'send':
                const channel = interaction.channel;
                const fetchRolesQuery = 'SELECT role_id, label, description, emoji FROM reaction_roles WHERE guild_id = ?';
                const roles = await new Promise((resolve, reject) => {
                    query(fetchRolesQuery, [guildId], (err, results) => {
                        if (err) {
                            console.error('Error fetching reaction roles:', err);
                            return reject(err);
                        }
                        resolve(results);
                    });
                });

                const maxOptionsPerMenu = 25; 
                let selectMenus = [];
                let currentOptions = [];
                
                roles.forEach((role, index) => {
                    const option = new StringSelectMenuOptionBuilder()
                        .setLabel(role.label)
                        .setDescription(role.description)
                        .setValue(role.role_id)
                        .setEmoji(role.emoji);

                    currentOptions.push(option);

                    if (currentOptions.length === maxOptionsPerMenu || index === roles.length - 1) {
                        const selectMenu = new StringSelectMenuBuilder()
                            .setCustomId(`reaction_role_menu_${index}`)
                            .setPlaceholder('Select a role...')
                            .addOptions(currentOptions);

                        selectMenus.push(selectMenu);
                        currentOptions = [];
                    }
                });

                const actionRows = selectMenus.map(menu => {
                    return new ActionRowBuilder().addComponents(menu);
                });

                const embed = new EmbedBuilder()
                    .setColor("Blurple")
                    .setTitle(`${interaction.guild.name} Reaction Roles`)
                    .setDescription(`Select a role from the menu:`)
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                await interaction.reply({ content: `Successfully sent the reaction role system.`, ephemeral: true });
                
                await channel.send({ embeds: [embed], components: actionRows });
                break;

            default:
                await interaction.reply({ content: 'Invalid subcommand.', ephemeral: true });
                break;
        }
    },
};