const { SlashCommandBuilder, EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require("discord.js");
const config = require("../../../config.js");
const moment = require('moment');
const { query } = require('../../database');

const LOGGING_CHANNEL_ID = config.gBanLoggingChannelId;
const BYPASS_ROLE_ID = config.bypassRoleId;
const COOLDOWN_PERIOD = config.cooldownPeriod * 60 * 1000;
const cooldowns = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName("globalban")
        .setDescription("Global ban a user from all servers the bot is in")
        .addUserOption((option) =>
            option.setName("user").setDescription("The user to global ban").setRequired(true)
        )
        .addStringOption((option) =>
            option.setName("reason").setDescription("The reason for the global ban").setRequired(true)
        ),
    async execute(interaction, client) {
        await interaction.deferReply();

        const user = interaction.options.getUser("user");
        const userWhoRanCommand = interaction.user;
        const guildId = interaction.guild.id;
        const guild = interaction.guild;

        const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
        const roleIds = interactionMember.roles.cache.map(role => role.id);

        let permissions;
        try {
            permissions = await query('SELECT role_id FROM permissions WHERE guild_id = ? AND role_id IN (?) AND globalban_permissions = 1', [guildId, roleIds]);
        } catch (error) {
            console.error("Error retrieving permissions:", error);
            await interaction.editReply({ content: "An error occurred while checking permissions." });
            return;
        }

        if (permissions.length === 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You do not have the required globalban permissions to use this command.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [embed] });
            return;
        }

        if (!interactionMember.roles.cache.has(BYPASS_ROLE_ID)) {
            if (cooldowns.has(interaction.user.id)) {
                const expirationTime = cooldowns.get(interaction.user.id) + COOLDOWN_PERIOD;
                if (Date.now() < expirationTime) {
                    const timeLeft = (expirationTime - Date.now()) / 1000;
                    const cooldownEmbed = new EmbedBuilder()
                        .setColor("Red")
                        .setDescription(`You are currently on global ban cooldown. Time left: ${timeLeft.toFixed(0)} seconds.`);
                    return interaction.editReply({ embeds: [cooldownEmbed] });
                }
            }
        }

        const targetUser = await client.users.fetch(user.id);
        if (!targetUser) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**User not found.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            return interaction.editReply({ embeds: [embed] });
        }

        if (user.id === interaction.user.id) {
            const selfBanEmbed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**You can't global ban yourself.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            return interaction.editReply({ embeds: [selfBanEmbed] });
        }

        const reason = interaction.options.getString('reason') || 'No reason provided';
        const targetMember = await guild.members.fetch(user.id).catch(() => null);

        if (targetMember) {
            const executorHighestRole = interactionMember.roles.highest.position;
            const targetHighestRole = targetMember.roles.highest.position;

            if (executorHighestRole <= targetHighestRole) {
                const embed = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription("**You can't global ban that user because they have the same/higher role than you.**")
                    .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                    .setTimestamp();
                return await interaction.editReply({ embeds: [embed] });
            }
        }

        const dmEmbed = new EmbedBuilder()
            .setColor("Red")
            .setTitle("Globally Banned")
            .setDescription("You have been globally banned")
            .addFields(
                { name: 'User:', value: `${user}`, inline: true },
                { name: 'Server:', value: `**${guild.name}**`, inline: true },
                { name: 'Staff Member:', value: `${userWhoRanCommand}`, inline: true },
                { name: 'Reason:', value: `\`\`\`${reason}\`\`\`` },
            )
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

        try {
            await targetUser.send({ embeds: [dmEmbed] });
        } catch (dmError) {
            if (dmError.code === 50007) {
                console.error('Cannot send messages to this user');
            } else {
                console.error('Error sending DM to user:', dmError);
            }
        }

        let globalBanResults;
        try {
            globalBanResults = await query('SELECT * FROM globalbans WHERE userid = ?', [targetUser.id]);
        } catch (error) {
            console.error("Error checking global ban status:", error);
            await interaction.editReply({ content: "An error occurred while checking global ban status." });
            return;
        }

        if (globalBanResults.length > 0) {
            const embed = new EmbedBuilder()
                .setColor("Red")
                .setDescription("**This user is already globally banned.**")
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();
            return interaction.editReply({ embeds: [embed] });
        }

        const formattedDate = moment().format("MM-DD-YYYY HH:mm");
        try {
            await query('INSERT INTO globalbans (userid, reason, staffMember, dateIssued, appealable) VALUES (?, ?, ?, ?, 0)', [targetUser.id, reason, interaction.user.id, formattedDate]);
        } catch (error) {
            console.error("Error inserting global ban record:", error);
            await interaction.editReply({ content: "An error occurred while recording the global ban." });
            return;
        }

        const allGuilds = client.guilds.cache;
        const banResults = [];

        for (const guild of allGuilds.values()) {
            try {
                await guild.members.ban(targetUser.id, { reason: `Global ban (By: ${userWhoRanCommand.tag}) - ${reason}` });
                banResults.push(guild.name);
            } catch (error) {
                console.error(`Error banning user from guild ${guild.name}:`, error);
            }
        }

        const today  = new Date()
        const currentTime = new Date().toLocaleTimeString('en-US', { hour12: false });

        const successEmbed = new EmbedBuilder()
            .setColor(0x2B2D31)
            .setTitle(`__Ban Case : ${targetUser.id}__`)
            .setDescription(`A Management Member will be required to review this ban. False bans can lead to punishments if reasoning or proof is invalid.\n\n Please make sure to right click and create thread with evidence.`)
            .addFields(
                { name: 'Staff Member', value: `${userWhoRanCommand}`, inline: true },
                { name: 'Staff Member ID:', value: `\`\`\`${userWhoRanCommand.id}\`\`\``, inline: true },
                { name: ' ', value: ` `, inline: false },
                { name: 'Offender', value: `${targetUser}`, inline: true },
                { name: 'Offender ID', value: `\`\`\`${targetUser.id}\`\`\``, inline: true },
                { name: 'Ban Information', value: `\`\`\`ini\n[SASNET-GBAN : ${targetUser.id}]\n• Reason: ${reason}\n• Offender Username: ${targetUser.username}\n• Offender ID: ${targetUser.id}\n\n[SASNET-SYNC Authentication]\n• This Ban Has Been Authenticated By SASNET-SYNC as of ${today.toLocaleDateString("en-US")} ${currentTime} EST. \n\`\`\``, inline: false },
            )
            .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ embeds: [successEmbed] });

        const loggingChannel = guild.channels.cache.get(LOGGING_CHANNEL_ID);
        const approveGBan = new ButtonBuilder()
            .setCustomId('approveGBan')
            .setLabel('Approve Global Ban')
            .setStyle(ButtonStyle.Success);

        const denyGBan = new ButtonBuilder()
            .setCustomId('denyGBan')
            .setLabel('Revoke Global Ban')
            .setStyle(ButtonStyle.Danger);

        const remindGBanProof = new ButtonBuilder()
            .setCustomId('remindGBanProof')
            .setLabel('Remind Global Ban Proof')
            .setStyle(ButtonStyle.Secondary);

        if (loggingChannel) {
            await loggingChannel.send({
                content: `${userWhoRanCommand}`,
                embeds: [successEmbed],
                components: [new ActionRowBuilder().addComponents(approveGBan, denyGBan, remindGBanProof)],
            });
        }

        cooldowns.set(interaction.user.id, Date.now());
        setTimeout(() => cooldowns.delete(interaction.user.id), COOLDOWN_PERIOD);
    },
};