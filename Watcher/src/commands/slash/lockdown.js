const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const config = require("../../../config.js");
const { query } = require('../../database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Lock down or release specific channels')
    .addSubcommand(command =>
      command.setName('channel')
        .setDescription('Lockdown a specific channel in the server')
        .addChannelOption(option => option.setName("channel").setDescription("The channel you wish to lockdown").setRequired(true)),
    )
    .addSubcommand(command =>
      command.setName('releasechannel')
        .setDescription('Release lockdown from a specific channel in the server')
        .addChannelOption(option => option.setName("channel").setDescription("The channel you wish to release lockdown from").setRequired(true)),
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
        case 'channel':
          const channel = interaction.options.getChannel("channel");
          const roleEveryone = interaction.guild.roles.everyone;

          await channel.permissionOverwrites.edit(roleEveryone, {
            SendMessages: false,
          });

          const channelEmbed = new EmbedBuilder()
            .setColor("Green")
            .setTitle("Channel Lockdown")
            .setDescription(`Channel ${channel} has been locked down.`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();
          await interaction.reply({ embeds: [channelEmbed] });
          break;

        case 'releasechannel':
          const releaseChannel = interaction.options.getChannel("channel");

          await releaseChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
            SendMessages: null, 
          });

          const releaseChannelEmbed = new EmbedBuilder()
            .setColor("Blue")
            .setTitle("Channel Lockdown Released")
            .setDescription(`Channel ${releaseChannel} lockdown has been released.`)
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();
          await interaction.reply({ embeds: [releaseChannelEmbed] });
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