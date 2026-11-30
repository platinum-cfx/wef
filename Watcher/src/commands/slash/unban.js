const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Unban a member from the server')
        .addUserOption(option => option.setName('user').setDescription('Select a member to unban').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Reason for unbanning')),
    
    async execute(interaction) {
        const userToUnban = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const guildId = interaction.guild.id;

        await interaction.deferReply();

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND unban_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required unban permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        try {
            await interaction.guild.members.unban(userToUnban.id, reason);

            const successEmbed = new EmbedBuilder()
                .setColor('Green')
                .setTitle('User Unbanned')
                .setDescription(`${userToUnban} has been unbanned from the server.\nReason: ${reason}`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [successEmbed], ephemeral: true });

        } catch (error) {
            console.error('Error processing unban:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor('Red')
                .setDescription('**An error occurred while unbanning the member.**')
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            await interaction.editReply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};