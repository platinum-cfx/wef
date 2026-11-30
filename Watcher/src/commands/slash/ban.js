const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a member from the server')
        .addUserOption(option => option.setName('user').setDescription('Select a member to ban').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Reason for banning')),
    
    async execute(interaction) {
        const memberToBan = interaction.options.getMember('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const userWhoRanCommand = interaction.user;
        const guildId = interaction.guild.id;

        await interaction.deferReply();

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        const permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND ban_permissions = 1', [guildId, roleIds]);

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required ban permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        try {
            if (!interactionMember) {
                interactionMember = await interaction.guild.members.fetch(userWhoRanCommand.id);
            }

            const targetUserRolePosition = memberToBan.roles.highest.position;
            const requestUserRolePosition = interactionMember.roles.highest.position;

            if (targetUserRolePosition >= requestUserRolePosition) {
                const embed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**You can't ban that user because they have the same/higher role than you.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                return interaction.editReply({ embeds: [embed] });
            }

            if (memberToBan.id === userWhoRanCommand.id) {
                const selfBanEmbed = new EmbedBuilder()
                    .setColor('Red')
                    .setDescription('**You cannot ban yourself!**')
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();

                return interaction.editReply({ embeds: [selfBanEmbed] });
            }

            await interaction.guild.members.ban(memberToBan, { reason });

            const successEmbed = new EmbedBuilder()
                .setColor('Green')
                .setTitle('User Banned')
                .setDescription(`${memberToBan} has been banned from the server.\nReason: ${reason}`)
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            await interaction.editReply({ embeds: [successEmbed] });

        } catch (error) {
            console.error('Error processing ban:', error);
            const errorEmbed = new EmbedBuilder()
                .setColor('Red')
                .setDescription('**An error occurred while banning the member.**')
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            await interaction.editReply({ embeds: [errorEmbed] });
        }
    }
};