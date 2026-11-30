const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require('../../database');
const config = require("../../../config.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName('whitelist')
    .setDescription('Manage bot whitelisting')
    .addSubcommand(command =>
      command.setName('add')
        .setDescription('Whitelist a bot')
        .addUserOption(option =>
          option.setName('user')
            .setDescription('Select the bot you want to whitelist')
            .setRequired(true)
        )
    )
    .addSubcommand(command =>
      command.setName('remove')
        .setDescription('Remove whitelist from a bot')
        .addUserOption(option =>
          option.setName('user')
            .setDescription('Select the bot you want to remove from whitelist')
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
        case 'add':
          const mentionedUserAdd = interaction.options.getUser('user');

          await query('INSERT INTO whitelist (id, guild_id) VALUES (?, ?)', [mentionedUserAdd.id, guildId]);

          const embedAdd = new EmbedBuilder()
            .setColor("Green")
            .setTitle("Bot Whitelisted")
            .setDescription(`${mentionedUserAdd} has been whitelisted.`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

          await interaction.reply({ embeds: [embedAdd] });
          break;

        case 'remove':
          const mentionedUserRemove = interaction.options.getUser('user');

          await query('DELETE FROM whitelist WHERE id = ? AND guild_id = ?', [mentionedUserRemove.id, guildId]);

          const embedRemove = new EmbedBuilder()
            .setColor("Red")
            .setTitle("Bot Removed from Whitelist")
            .setDescription(`${mentionedUserRemove} has been removed from the whitelist.`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

          await interaction.reply({ embeds: [embedRemove] });
          break;

        default:
          await interaction.reply('Invalid subcommand.');
      }
    } catch (error) {
      console.error('Error:', error);
      return interaction.reply({ content: 'An error occurred. Please try again later.', ephemeral: true });
    }
  }
};