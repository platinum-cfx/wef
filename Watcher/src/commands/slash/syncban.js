const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { query } = require('../../database');
const config = require('../../../config.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('syncbans')
    .setDescription('Sync global bans with guild bans'),

  async execute(interaction) {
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
      const globalBans = await query('SELECT userid AS user_id, reason FROM globalbans');

      const banPromises = globalBans.map(ban => {
        return interaction.guild.members.ban(ban.user_id, { reason: ban.reason })
          .then(() => {
            console.log(`Banned user ${ban.user_id} for reason: ${ban.reason}`);
          })
          .catch(error => {
            console.error('Error banning user:', error);
          });
      });

      await Promise.all(banPromises); 

      return interaction.reply({ content: 'Global bans synced successfully.', ephemeral: true });
    } catch (error) {
      console.error('Error syncing bans:', error);
      return interaction.reply({ content: 'An error occurred while syncing bans.', ephemeral: true });
    }
  },
};