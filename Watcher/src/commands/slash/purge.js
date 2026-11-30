const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { query } = require('../../database'); 
const config = require("../../../config.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete a specified number of messages.')
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('The number of messages to delete.')
                .setRequired(true)),
    async execute(interaction) {
        const amount = interaction.options.getInteger('amount');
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

        try {
            const messages = await interaction.channel.bulkDelete(amount, true);

            const successEmbed = new EmbedBuilder()
                .setColor("Green")
                .setDescription(`${messages.size} messages purged by ${interactionMember}`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            interaction.reply({ embeds: [successEmbed] });
        } catch (error) {
            console.error('Error purging messages:', error);
            interaction.reply({ content: 'An error occurred while purging messages.', ephemeral: true });
        }
    },
};