const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { query } = require('../../database'); 
const config = require("../../../config.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sticky')
    .setDescription('Manage the sticky system')
    .addSubcommand(command =>
      command.setName('add')
        .setDescription('Add a sticky message')
        .addStringOption(option => option.setName('message').setDescription(`The message you want to stick to the chat`).setRequired(true))
        .addNumberOption(option => option.setName('count').setDescription('How frequently you want the sticky message to be sent.').setRequired(false))
    )
    .addSubcommand(command =>
      command.setName('remove')
        .setDescription('Remove sticky from this channel')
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

    try {
      switch (subcommand) {
        case 'add':
          const string = interaction.options.getString("message");
          const amount = interaction.options.getNumber('count') || 1;

          const stickyCheckResults = await query('SELECT * FROM StickyMessages WHERE ChannelID = ?', [interaction.channel.id]);

          if (stickyCheckResults.length === 0) {
            const msg = await interaction.channel.send({ content: `**__Stickied Message__** \n\n${string}` });

            await query('INSERT INTO StickyMessages (ChannelID, Message, MaxCount, LastMessageID) VALUES (?, ?, ?, ?)', 
              [interaction.channel.id, string, amount, msg.id]);
            
            return interaction.reply({ content: "The sticky message has been set up", ephemeral: true });
          } else {
            return await interaction.reply({ content: "You already have a sticky message set up within this channel. Please use /unstick to remove it before setting up a new one.", ephemeral: true });
          }
          
        case 'remove':
          const removeStickyResults = await query('SELECT * FROM StickyMessages WHERE ChannelID = ?', [interaction.channel.id]);

          if (removeStickyResults.length === 0) {
            return await interaction.reply({ content: "There is no sticky message in this channel", ephemeral: true });
          } else {
            try {
              const lastMessageID = removeStickyResults[0].LastMessageID;
              const message = await interaction.channel.messages.fetch(lastMessageID);
              await message.delete();
            } catch (err) {
              console.error('Error fetching or deleting message:', err);
            }
          }

          await query('DELETE FROM StickyMessages WHERE ChannelID = ?', [interaction.channel.id]);
          return await interaction.reply({ content: "The current sticky message within the channel has been deleted", ephemeral: true });

        default:
          await interaction.reply({ content: 'Invalid subcommand.', ephemeral: true });
      }
    } catch (error) {
      console.error('Error:', error);
      return interaction.reply({ content: 'An error occurred. Please try again later.', ephemeral: true });
    }
  }
};

function createErrorEmbed(description) {
  return new EmbedBuilder()
    .setColor("Red")
    .setDescription(`**Error:** ${description}`)
    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
    .setTimestamp();
};