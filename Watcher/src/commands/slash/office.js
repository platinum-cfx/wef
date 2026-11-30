const { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionsBitField } = require('discord.js');
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('office')
        .setDescription('Manage Personal Offices.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('grant')
                .setDescription('Grant a personal office to a user.')
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('Who is the office for?')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName('type')
                        .setDescription('Select the type of office.')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Normal', value: 'normal' },
                            { name: 'Management', value: 'management' }
                        )
                )
                .addStringOption(option =>
                    option.setName('name')
                        .setDescription('What should the office be named? (Max 100 characters)')
                        .setRequired(false)
                )
                .addBooleanOption(option =>
                    option.setName('viewable')
                        .setDescription('Can everyone see the office?')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('remove')
                .setDescription('Remove a personal office from a user.')
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('Who is the office for?')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edit your office (rename or change visibility).')
                .addStringOption(option =>
                    option.setName('name')
                        .setDescription('What do you want to change the name to?')
                        .setRequired(false)
                )
                .addBooleanOption(option =>
                    option.setName('visible')
                        .setDescription('True: Everyone Can See It | False: No One Can See It')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('access')
                .setDescription('Add or remove a user\'s access to your office.')
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('Who do you want to add/remove?')
                        .setRequired(true)
                )
                .addBooleanOption(option =>
                    option.setName('grant')
                        .setDescription('True to grant access, false to remove.')
                        .setRequired(true)
                )
        ),
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'grant' || subcommand === 'remove') {
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return interaction.reply({ content: 'You do not have permission to use this command.', ephemeral: true });
            }
        }

        const user = interaction.options.getUser('user');
        const name = interaction.options.getString('name') || `${user.username}'s Office`;
        const type = interaction.options.getString('type');
        const viewable = interaction.options.getBoolean('viewable') ?? true;

        if (name.length > 100) {
            return interaction.reply({ content: 'Office name exceeds the 100 character limit.', ephemeral: true });
        }

        const [settings] = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
        const themeColor = settings?.themeColor || '#000000';
        const [logChannels] = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
        const logChannel = interaction.client.channels.cache.get(logChannels?.officeSystem);

        if (!logChannel) {
            return interaction.reply({ content: 'Log channel not found.', ephemeral: true });
        }

        try {
            if (subcommand === 'grant') {
                const [existingOffice] = await query('SELECT * FROM personaloffices WHERE userID = ?', [user.id]);

                if (existingOffice) {
                    return interaction.reply({ content: 'This user already has an office.', ephemeral: true });
                }

                const parentCategory = type === 'normal' ? settings.officeCategory : settings.managementCategory;
                const category = interaction.guild.channels.cache.get(parentCategory);

                if (!category) {
                    return interaction.reply({ content: 'Category for office not found.', ephemeral: true });
                }

                const logEmbed = new EmbedBuilder()
                    .setTitle('Office Granted')
                    .setDescription(`**User:** ${user}\n**Granted By:** ${interaction.user}\n**Name:** ${name}`)
                    .setColor(themeColor)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });

                const newVoiceChannel = await interaction.guild.channels.create({
                    name,
                    type: ChannelType.GuildVoice,
                    parent: category,
                });

                const permissions = [
                    {
                        id: interaction.guild.roles.everyone.id,
                        deny: viewable ? [PermissionsBitField.Flags.Connect] : [PermissionsBitField.Flags.ViewChannel],
                    },
                    {
                        id: user.id,
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect],
                    },
                ];

                await newVoiceChannel.permissionOverwrites.set(permissions);
                await query('INSERT INTO personaloffices (userID, channelId) VALUES (?, ?)', [user.id, newVoiceChannel.id]);

                const embed = new EmbedBuilder()
                    .setTitle('Office Granted')
                    .setDescription(`${user} has been granted an office (${name}).`)
                    .setColor(themeColor)
                    .setTimestamp();

                return interaction.reply({ embeds: [embed] });
            }

            if (subcommand === 'remove') {
                const [existingOffice] = await query('SELECT * FROM personaloffices WHERE userID = ?', [user.id]);

                if (!existingOffice) {
                    return interaction.reply({ content: 'This user does not have an office.', ephemeral: true });
                }

                const channelIdToDelete = existingOffice.channelId;
                await query('DELETE FROM personaloffices WHERE userID = ?', [user.id]);

                const channel = interaction.client.channels.cache.get(channelIdToDelete);
                if (channel) {
                    await channel.delete();
                }

                const embed = new EmbedBuilder()
                    .setTitle('Office Removed')
                    .setDescription(`${user}'s office has been removed.`)
                    .setColor(themeColor)
                    .setTimestamp();
                await interaction.reply({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('Office Removed')
                    .setDescription(`**User:** ${user}\n**Removed By:** ${interaction.user}`)
                    .setColor(themeColor)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }

            if (subcommand === 'edit') {
                const nameOfOffice = interaction.options.getString('name');
                const visibility = interaction.options.getBoolean('visible');
                const [personalOffice] = await query('SELECT * FROM personaloffices WHERE userID = ?', [interaction.user.id]);

                if (!personalOffice) {
                    return interaction.reply({ content: 'You do not have an office!', ephemeral: true });
                }

                const channelToEdit = interaction.client.channels.cache.get(personalOffice.channelId);

                if (nameOfOffice) {
                    await channelToEdit.setName(nameOfOffice);
                }

                if (visibility !== undefined) {
                    await channelToEdit.permissionOverwrites.edit(interaction.guild.roles.everyone.id, {
                        ViewChannel: visibility,
                    });
                }

                const embed = new EmbedBuilder()
                    .setTitle('Office Edited')
                    .setDescription(`**New Name:** ${nameOfOffice || 'No Change'}\n**New Visibility:** ${visibility ? 'Everyone Can See It' : 'No One Can See It'}\n**Edited By:** ${interaction.user}`)
                    .setColor(themeColor)
                    .setTimestamp();
                await interaction.reply({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('Office Edited')
                    .setDescription(`**New Name:** ${nameOfOffice || 'No Change'}\n**New Visibility:** ${visibility ? 'Everyone Can See It' : 'No One Can See It'}\n**Edited By:** ${interaction.user}`)
                    .setColor(themeColor)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }

            if (subcommand === 'access') {
                const grant = interaction.options.getBoolean('grant');
                const [officeData] = await query('SELECT * FROM personaloffices WHERE userID = ?', [interaction.user.id]);

                if (!officeData) {
                    return interaction.reply({ content: 'You do not have an office to manage!', ephemeral: true });
                }

                const officeChannel = interaction.guild.channels.cache.get(officeData.channelId);

                if (grant) {
                    await officeChannel.permissionOverwrites.create(user.id, {
                        ViewChannel: true,
                        Connect: true,
                    });

                    return interaction.reply({ content: `${user} has been granted access to your office.`, ephemeral: true });
                } else {
                    await officeChannel.permissionOverwrites.delete(user.id);
                    return interaction.reply({ content: `${user}'s access to your office has been removed.`, ephemeral: true });
                }
            }
        } catch (error) {
            console.error(error);
            return interaction.reply({ content: 'There was an error processing your request.', ephemeral: true });
        }
    },
};