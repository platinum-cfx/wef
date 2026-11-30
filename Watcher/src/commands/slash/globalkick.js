const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../../config.js');
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('globalkick')
        .setDescription('Kick a user from all servers.')
        .addUserOption(option => option.setName('user').setDescription('The user to be kicked').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Reason for the kick').setRequired(false)),
    async execute(interaction) {
        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const userWhoRanCommand = interaction.user;
        const guildId = interaction.guild.id;
        const guild = interaction.guild;

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND globalkick_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required global kick permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.reply({ embeds: [embed] });
            return;
        }

        const invokerMember = await guild.members.fetch(userWhoRanCommand.id);
        const targetMember = await guild.members.fetch(user.id);

        if (invokerMember.roles.highest.comparePositionTo(targetMember.roles.highest) <= 0) {
            const errorEmbed = new EmbedBuilder()
                .setColor("Red")
                .setDescription('You cannot kick a user with equal or higher roles than yours.')
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            return interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }

        for (const guild of interaction.client.guilds.cache.values()) {
            if (guild.members.cache.has(user.id)) {
                try {
                    await guild.members.kick(user, { reason });
                } catch (error) {
                    console.error(`Failed to kick user from ${guild.name}:`, error);
                }
            }
        }

        const successEmbed = new EmbedBuilder()
            .setColor("Green")
            .setTitle("Globally Kicked")
            .setDescription(`${user} has been globally kicked from **${guild.name}**.`)
            .addFields(
                { name: 'Username:', value: `${user.username}`, inline: true },
                { name: 'User ID:', value: `${user.id}`, inline: true },
                { name: 'Kicked by:', value: `${userWhoRanCommand}`, inline: true },
                { name: 'Reason', value: `\`\`\`${reason}\`\`\`` },
            )
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

        interaction.reply({ embeds: [successEmbed] });
    },
};