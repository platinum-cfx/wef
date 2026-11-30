const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { query } = require('../../database');
const config = require("../../../config.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify')
    .setDescription('Manage the verify system')
    .addSubcommand(command =>
      command.setName('setup')
        .setDescription('Setup the verify system')
        .addChannelOption(option => option.setName('channel').setDescription('The verification channel').setRequired(true))
        .addRoleOption(option => option.setName('verify_role').setDescription('The verified role').setRequired(true))
        .addRoleOption(option => option.setName('unverify_role').setDescription('The unverified role').setRequired(true))
    )
    .addSubcommand(command =>
      command.setName('remove')
        .setDescription('Remove the verify system')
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
        case 'setup': {
          const channel = interaction.options.getChannel('channel');
          const verify_role = interaction.options.getRole('verify_role');
          const unverify_role = interaction.options.getRole('unverify_role');

          await query(
            'INSERT INTO verify_settings (guild_id, channel_id, verify_role_id, unverify_role_id) VALUES (?, ?, ?, ?)',
            [guildId, channel.id, verify_role.id, unverify_role.id]
          ).catch(err => {
            console.error('Error inserting verification settings:', err);
            return interaction.reply({ content: 'An error occurred while setting up the verification system. Please try again later.', ephemeral: true });
          });

          const verifyButton = new ButtonBuilder()
            .setCustomId('verify')
            .setLabel('Verify')
            .setStyle(ButtonStyle.Primary);

          const row = new ActionRowBuilder()
            .addComponents(verifyButton);

          const successEmbed = new EmbedBuilder()
            .setColor("Green")
            .setTitle(`Verify System`)
            .setDescription(`To verify in **${interaction.guild.name}**, click the button below.`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

          await interaction.reply({ content: `You have successfully set up the Verification System.`, ephemeral: true });
          await channel.send({ embeds: [successEmbed], components: [row] });

          break;
        }

        case 'remove': {
          await query(
            'DELETE FROM verify_settings WHERE guild_id = ?',
            [guildId]
          ).catch(err => {
            console.error('Error deleting verify settings:', err);
            return interaction.reply({ content: 'An error occurred while removing the verification system.', ephemeral: true });
          });

          const successEmbed = new EmbedBuilder()
            .setColor("Green")
            .setDescription(`**Verification System removed successfully!**`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();
          return interaction.reply({ embeds: [successEmbed] });
        }

        default:
          await interaction.reply('Invalid subcommand.');
      }
    } catch (error) {
      console.error('Error:', error);
      return interaction.reply({ content: 'An unexpected error occurred. Please try again later.', ephemeral: true });
    }
  }
};