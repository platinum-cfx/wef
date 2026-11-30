const config = require("../../config.js");
const { EmbedBuilder } = require("discord.js");
const { query } = require('../database');

module.exports = {
    name: 'guildMemberAdd',
    async execute(member, client) {
        try {
            const results = await query(`SELECT * FROM WelcomeSystem WHERE GuildID = ?`, [member.guild.id]);

            if (results.length === 0) {
                console.log('Welcome System not set up for guild:', member.guild.name);
                return;
            } 
            
            const data = results[0];
            let messageWelcome = data.Message
                .replace('${tag}', member.user.tag)
                .replace('${id}', member.user.id)
                .replace('${mention}', `<@${member.user.id}>`)
                .replace('${server}', member.guild.name);

            const defaultMessage = new EmbedBuilder()
                .setTitle(`Welcome ${member.user.tag}`)
                .setColor("Blue")
                .setDescription(`Hey <@${member.user.id}>, welcome to ${member.guild.name}`)
                .setFooter({ text: config.footer, iconURL: client.user.displayAvatarURL() }) 
                .setTimestamp();

            const channelSend = client.channels.cache.get(data.ChannelID);
            const assignedRole = member.guild.roles.cache.get(data.AssignedRoleID);

            if (assignedRole) {
                try {
                    await member.roles.add(assignedRole);
                } catch (error) {
                    console.error('Error adding role:', error);
                }
            } else {
                console.error(`Role with ID ${data.AssignedRoleID} not found in guild: ${member.guild.name}`);
            }

            const embed = new EmbedBuilder()
                .setColor("Blue")
                .setDescription(messageWelcome || defaultMessage)
                .setAuthor({ name: member.guild.name, iconURL: member.user.displayAvatarURL() })
                .setFooter({ text: config.footer, iconURL: client.user.displayAvatarURL() }) 
                .setTimestamp();

            if (data.Image) {
                try {
                    new URL(data.Image);
                    embed.setImage(data.Image);
                } catch (urlError) {
                    console.error('Invalid URL:', urlError.message);
                }
            }

            if (channelSend) {
                await channelSend.send({ embeds: [embed] });
            } else {
                console.error(`Channel with ID ${data.ChannelID} not found in guild: ${member.guild.name}`);
            }
        } catch (error) {
            console.error('Error processing guild member add event:', error);
        }
    }
};