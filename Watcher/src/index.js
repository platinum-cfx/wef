const config = require("../config.js");
const { Client, GatewayIntentBits, EmbedBuilder, TextInputBuilder, ModalBuilder, AttachmentBuilder, Embeconuilder, PermissionsBitField, Permissions, MessageManager, Embed, Collection, Events, AuditLogEvent, Partials, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, DMChannel, InteractionCollector, SelectMenuBuilder } = require(`discord.js`);
const fs = require('fs'); 
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessageTyping, GatewayIntentBits.DirectMessages, GatewayIntentBits.MessageContent, Object.keys(GatewayIntentBits)], partials: [Partials.Message, Partials.Channel, Partials.Reaction] }); 
const { query } = require('./database');
const cfx = require("cfx-api");
const { inspect } = require('util');
const schedule = require('node-schedule');
const process = require('node:process');
client.commands = new Collection();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const axios = require('axios');

/**
 * Anti-nuke protection: config.owners, the guild owner, guild Administrators, and the
 * config.staffRoleIds roles are never treated as nukers. Accepts a guild plus an
 * audit-log User or GuildMember (or raw id). Fails closed (never strips on errors).
 */
async function isProtectedStaff(guild, userLike) {
    try {
        if (!userLike) return true;
        const userId = typeof userLike === 'string' ? userLike : userLike.id;
        if (!userId) return true;
        const ownerIds = Array.isArray(config.owners) ? config.owners : [];
        if (ownerIds.includes(userId)) return true;
        if (guild && guild.ownerId === userId) return true;
        if (client && client.user && userId === client.user.id) return true;
        let member = null;
        if (userLike.roles && userLike.roles.cache) {
            member = userLike;
        } else if (guild) {
            member = await guild.members.fetch(userId).catch(() => null);
        }
        if (!member) return true; // can't verify -> don't punish
        const staffIds = Array.isArray(config.staffRoleIds) ? config.staffRoleIds : [];
        if (staffIds.some(id => member.roles.cache.has(id))) return true;
        if (member.permissions && member.permissions.has(PermissionsBitField.Administrator)) return true;
        return false;
    } catch (error) {
        console.error('Error checking protected status:', error);
        return true;
    }
}

// Sync variant for messageCreate (no fetches — uses cached member only).
function isAuthorizedSender(message) {
    try {
        if (!message || message.author.bot) return false;
        const ownerIds = Array.isArray(config.owners) ? config.owners : [];
        if (ownerIds.includes(message.author.id)) return true;
        if (message.guild && message.guild.ownerId === message.author.id) return true;
        const member = message.member;
        if (member) {
            if (member.permissions.has(PermissionsBitField.Administrator)) return true;
            const staffIds = Array.isArray(config.staffRoleIds) ? config.staffRoleIds : [];
            if (staffIds.some(id => member.roles.cache.has(id))) return true;
        }
        return false;
    } catch {
        return false;
    }
}

const commandModules = [
    require('./commands/slash/assignrole'),
    require('./commands/slash/ban'),
    require('./commands/slash/blacklist'),
    require('./commands/slash/globalban'),
    require('./commands/slash/globalkick'),
    require('./commands/slash/globalnick'),
    require('./commands/slash/lockdown'),
    require('./commands/slash/office'),
    require('./commands/slash/permission'),
    require('./commands/slash/purge'),
    require('./commands/slash/reactionrole'),
    require('./commands/slash/rolestrip'),
    require('./commands/slash/serverinfo'),
    require('./commands/slash/settings'),
    require('./commands/slash/sticky'),
    require('./commands/slash/syncban'),
    require('./commands/slash/unassignrole'),
    require('./commands/slash/unban'),
    require('./commands/slash/unblacklist'),
    require('./commands/slash/unglobalban'),
    require('./commands/slash/unrolestrip'),
    require('./commands/slash/user'),
    require('./commands/slash/userinfo'),
    require('./commands/slash/verify'),
    require('./commands/slash/view'),
    require('./commands/slash/welcome'),
    require('./commands/slash/whitelist')
];

const eventModules = [
    require('./events/blacklistDetection'),
    require('./events/interactionCreate'),
    require('./events/ready'),
    require('./events/welcomeSettings')
];

(async () => {
    require('./functions/handleCommands')(client);
    require('./functions/handleEvents')(client);
    await client.handleEvents(eventModules);
    await client.handleCommands(commandModules);
    client.login(config.TOKEN)
})();

var figlet = require("figlet");
const { red, greenBright, cyan, yellow } = require("chalk");

figlet("Watcher", function (err, data) {
  if (err) {
    console.dir(err);
    return;
  }
  console.log(cyan(data));
  console.log(cyan("Created by Kratos Development - https://store.kratosdev.xyz/"));
  console.log(cyan(`[Invite Link] https://discord.com/api/oauth2/authorize?client_id=${config.clientID}&permissions=8&scope=bot%20applications.commands`))
});

const app = express();
const PORT = Number(config.PORT) || 2000;
app.use(express.json())

const invites = new Map();

client.on('ready', async () => {
    try {
        client.guilds.cache.forEach(async (guild) => {
            const guildInvites = await guild.invites.fetch();
            invites.set(guild.id, new Map(guildInvites.map(invite => [invite.code, invite.uses])));
        });
        console.log(`Invite tracker initialized for ${client.guilds.cache.size} guilds.`);
    } catch (error) {
        console.error(error);
    }
});

// Embed configuration for scheduled restart announcement
const restartEmbed = new EmbedBuilder()
  .setTitle('Miami Roleplay')
  .setDescription(
    'The server is currently restarting. Please allow a few seconds for the restart process to complete. We appreciate your patience!\n\n**✅ All services are online**\n```ini\n[SERVER-1: ONLINE]```'
  )
  .setURL(`https://${config.connectLink}`)
  .setColor('0055ff');

const timeZone = 'America/New_York';
schedule.scheduleJob({ hour: 4, minute: 0, tz: timeZone }, async () => {
  if (!config.restartChannelId) return; // restart announcement disabled (set restartChannelId in config.js to enable)
  try {
    const channel = await client.channels.fetch(config.restartChannelId); 
    if (channel.isTextBased()) {
      const sentMessage = await channel.send({ embeds: [restartEmbed] });
      console.log('Restart announcement sent at 4:00 AM EST');

      setTimeout(async () => {
        try {
          await sentMessage.delete();
          console.log('Restart announcement deleted after 6 hours');
        } catch (error) {
          console.error('Error deleting restart announcement:', error);
        }
      }, 6 * 60 * 60 * 1000); // 6 hrs
    }
  } catch (error) {
    console.error('Error sending restart announcement:', error);
  }
});

setInterval(async () => {
    if (!config.statusChannelId) return; // status embed disabled (set statusChannelId in config.js to enable)
    try {
        const cfxCodeSet = config.cfxServerCode && config.cfxServerCode !== 'YOURCODE';
        const [cfxStatus, serverStatus, serverStatusDev] = await Promise.all([
            cfx.fetchStatus().catch(() => null),
            cfxCodeSet ? cfx.fetchServer(config.cfxServerCode).catch(() => null) : null,
            config.devServerCode ? cfx.fetchServer(config.devServerCode).catch(() => null) : null
        ]);

        const row = await query('SELECT * FROM botsettings WHERE main = TRUE');

        if (!row || row.length === 0) {
            console.error("No bot settings found.");
            return;
        }

        const themeColor = row[0]?.themeColor ?? '#000000';
        const statusMessageId = row[0]?.statusmessageid ?? null;
        const channel = client.channels.cache.get(config.statusChannelId);

        if (!channel) {
            console.error("Channel not found.");
            return;
        }

        const guild = channel.guild;
        const serverIconURL = guild?.iconURL({ dynamic: true }) ?? null;

        const statusEmbed = new EmbedBuilder()
            .setAuthor({ name: `System Status` })
            .setTitle("Miami Roleplay")
            .setDescription("The embed is updated every 15 seconds with current player population, server, and CFX status.")
            .addFields([
                { name: "Server 1", value: `${serverStatus?.playersCountFromServerReport ?? "0"}/${config.serverMaxPlayers ?? 84} in server`, inline: true },
                ...(config.devServerCode ? [{ name: "Development", value: `${serverStatusDev?.playersCountFromServerReport ?? "0"}/32 in server`, inline: true }] : []),
                { name: "Server 1 Status", value: serverStatus ? "🟢 Online & Operational" : "🔴 Undergoing Maintenance", inline: false },
                { name: "Cfx.re Status", value: cfxStatus?.everythingOk ? "🟢 Online & Operational" : "🔴 Undergoing Maintenance", inline: false },
                { name: `Server 1 Connect`, value: `\`\`\`connect ${config.connectLink}\`\`\``, inline: false }
            ])
            .setColor("#24b4f2")
            .setFooter({ text: config.footer, iconURL: client.user.avatarURL() })
            .setTimestamp();

        const buttonRow = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setLabel('Connect')
                    .setStyle(ButtonStyle.Link)
                    .setEmoji('🔗')
                    .setURL(`https://${config.connectLink}`)
            );

        if (statusMessageId) {
            const existingMessage = await channel.messages.fetch(statusMessageId).catch(() => null);
            if (existingMessage) {
                await existingMessage.edit({ embeds: [statusEmbed], components: [buttonRow] });
            } else {
                const newMessage = await channel.send({ embeds: [statusEmbed], components: [buttonRow] });
                await query('UPDATE botsettings SET statusmessageid = ? WHERE main = TRUE', [newMessage.id]);
            }
        } else {
            const newMessage = await channel.send({ embeds: [statusEmbed], components: [buttonRow] });
            await query('UPDATE botsettings SET statusmessageid = ? WHERE main = TRUE', [newMessage.id]);
        }
    } catch (error) {
        console.error("An error occurred while updating status embed", error);
    }
}, 15 * 1000);

async function checkSasManagerStatus(ip, port) {
    try {
        const response = await fetch(config.managerStatusUrl || `http://216.39.242.251:2003/status`);
        if (!response.ok) {
            const errorText = await response.text();
            console.error(`Error fetching status: ${response.status} ${errorText}`);
            return false;
        }
        const data = await response.json();
        return data?.status === 'online';
    } catch (error) {
        console.error(`Failed to check bot status at http://216.39.242.251:2003`, error);
        return false;
    }
}

client.on('messageCreate', async message => {

    try {
        const results = await query(`SELECT * FROM StickyMessages WHERE ChannelID = ?`, [message.channel.id]);

        if (results.length === 0) {
            return;
        }

        const data = results[0];

        data.CurrentCount += 1;

        if (data.CurrentCount >= data.MaxCount) {
            try {
                const lastMessage = await message.channel.messages.fetch(data.LastMessageID);
                await lastMessage.delete();

                const newMessage = await message.channel.send({ content: `**__Stickied Message__**\n\n${data.Message}` });

                await query(`UPDATE StickyMessages SET LastMessageID = ?, CurrentCount = ? WHERE ChannelID = ?`, [newMessage.id, 0, message.channel.id]);
                data.LastMessageID = newMessage.id;
                data.CurrentCount = 0; 
            } catch (err) {
                console.error('Error updating sticky message:', err);
            }
        } else {
            await query(`UPDATE StickyMessages SET CurrentCount = ? WHERE ChannelID = ?`, [data.CurrentCount, message.channel.id]);
        }
    } catch (error) {
        console.error('Error fetching sticky messages:', error);
    }
});

client.on('interactionCreate', async interaction => {
    try {
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId.startsWith('reaction_role_menu_')) {
                const selectedRoleId = interaction.values[0];
                const selectedRole = interaction.guild.roles.cache.get(selectedRoleId);

                if (!selectedRole) {
                    const embed = new EmbedBuilder()
                        .setColor("Red")
                        .setDescription(`**Error: Could not find the selected role.**`)
                        .setFooter({ text: config.footer })
                        .setTimestamp();
                    return await interaction.reply({ embeds: [embed], ephemeral: true });
                }

                const memberHasRole = interaction.member.roles.cache.has(selectedRole.id);
                if (memberHasRole) {
                    await interaction.member.roles.remove(selectedRole);
                } else {
                    await interaction.member.roles.add(selectedRole);
                }

                const successEmbed = new EmbedBuilder()
                    .setColor("Green")
                    .setDescription(`The role ${selectedRole} has been ${memberHasRole ? 'removed' : 'added'}.`)
                    .setFooter({ text: config.footer })
                    .setTimestamp();
                await interaction.reply({ embeds: [successEmbed], ephemeral: true });
            }
        }

        if (interaction.isButton() && interaction.customId === 'verify') {
            const guildId = interaction.guild.id;
            const user = interaction.user;
            const results = await query('SELECT verify_role_id, unverify_role_id FROM verify_settings WHERE guild_id = ?', [guildId]);

            if (results.length === 0) {
                const errorEmbed = new EmbedBuilder()
                    .setColor('Red')
                    .setDescription('**Verification settings not found for this guild.**')
                    .setFooter({ text: config.footer })
                    .setTimestamp();
                return interaction.reply({ embeds: [errorEmbed], ephemeral: true });
            }

            const { verify_role_id: verifyRoleId, unverify_role_id: unverifyRoleId } = results[0];
            const member = await interaction.guild.members.fetch(user.id);

            if (member.roles.cache.has(verifyRoleId)) {
                const alreadyVerifiedEmbed = new EmbedBuilder()
                    .setColor('Yellow')
                    .setDescription('**You are already verified.**')
                    .setFooter({ text: config.footer })
                    .setTimestamp();
                return interaction.reply({ embeds: [alreadyVerifiedEmbed], ephemeral: true });
            }

            if (member.roles.cache.has(unverifyRoleId)) {
                await member.roles.remove(unverifyRoleId);
            }

            await member.roles.add(verifyRoleId);

            const successEmbed = new EmbedBuilder()
                .setColor('Green')
                .setDescription('**You have been verified successfully!**')
                .setFooter({ text: config.footer })
                .setTimestamp();
            return interaction.reply({ embeds: [successEmbed], ephemeral: true });
        }
    } catch (error) {
        console.error('Error handling interaction:', error);
        const errorEmbed = new EmbedBuilder()
            .setColor("Red")
            .setDescription('**An error occurred during the interaction.**')
            .setFooter({ text: config.footer })
            .setTimestamp();
        if (!interaction.replied) {
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isButton()) return;

    const { customId, user, guild } = interaction;

    const validCustomIds = ['approveGBan', 'denyGBan', 'remindGBanProof'];
    if (!validCustomIds.includes(customId)) {
        return;  
    }

    if (!guild) {
        console.error('Error: Guild not found.');
        await interaction.reply({ content: 'Error: Guild not found.', ephemeral: true });
        return;
    }

    try {
        const member = await guild.members.fetch(user.id);

        if (!member || !member.roles || !member.roles.cache) {
            console.error('Error: Unable to fetch member or roles.');
            await interaction.reply({ content: 'Error: Unable to fetch member or roles.', ephemeral: true });
            return;
        }

        const allowedRoleIds = Array.isArray(config.approveAndRevokeRoleIds) ? config.approveAndRevokeRoleIds : [];

        const hasAllowedRole = allowedRoleIds.some(roleId => member.roles.cache.has(roleId));

        if (!hasAllowedRole) {
            await interaction.reply({ content: 'You do not have permission to use this button.', ephemeral: true });
            return;
        }

        const message = interaction.message;
        if (!message || !message.embeds || message.embeds.length === 0) return;

        const embed = message.embeds[0];
        if (!embed.fields || embed.fields.length < 3) return;

        const targetUserId = embed.fields[1].value.replace(/[<@!>]/g, '').trim();
        const staffMemberId = embed.fields[2].value.replace(/[<@!>]/g, '').trim();

        if (!/^\d+$/.test(targetUserId) || !/^\d+$/.test(staffMemberId)) {
            return await interaction.reply({ content: 'Error: Invalid user ID format.', ephemeral: true });
        }

        let updatedButtonRow = new ActionRowBuilder();

        if (customId === 'approveGBan') {
            const approveButton = new ButtonBuilder()
                .setCustomId('approveGBan')
                .setLabel(`Global Ban Approved by: ${interaction.user.username}`)
                .setStyle(ButtonStyle.Success)
                .setDisabled(true);

            updatedButtonRow.addComponents(approveButton);
            await interaction.reply({ content: `Global Ban Approved for <@${targetUserId}>.`, ephemeral: true });

        } else if (customId === 'denyGBan') {
            const denyButton = new ButtonBuilder()
                .setCustomId('denyGBan')
                .setLabel(`Global Ban Revoked by: ${interaction.user.username}`)
                .setStyle(ButtonStyle.Danger)
                .setDisabled(true);

            await query('DELETE FROM globalbans WHERE userid = ?', [targetUserId]);
            await interaction.reply({ content: `Global Ban Revoked for <@${targetUserId}>.`, ephemeral: true });

            updatedButtonRow.addComponents(denyButton);

        } else if (customId === 'remindGBanProof') {
            const remindButton = new ButtonBuilder()
                .setCustomId('remindGBanProof')
                .setLabel('Reminder Sent')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true);

            const reminderEmbed = new EmbedBuilder()
                .setColor('Yellow')
                .setDescription(`**Reminder**: Provide proof for the global ban of <@${targetUserId}>.`)
                .setFooter({ text: config.footer })
                .setTimestamp();

            const staffMember = await client.users.fetch(staffMemberId);
            await staffMember.send({ embeds: [reminderEmbed] });

            await interaction.reply({ content: `Reminder sent to <@${staffMemberId}>.`, ephemeral: true });
            return;
        }

        if (updatedButtonRow.components.length > 0) {
            await message.edit({ components: [updatedButtonRow.toJSON()] });
        }
    } catch (error) {
        console.error('Error handling global ban interaction:', error);
        if (!interaction.replied) {
            await interaction.reply({ content: 'An error occurred while processing your request.', ephemeral: true });
        }
    }
});

async function RoleStrip(member, executor, action) {
    try {
        const rowf = await query('SELECT * FROM rolestrips WHERE user_id = ? AND guild_id = ?', [executor.id, member.guild.id]);

        const guild = client.guilds.cache.get(member.guild.id);
        const executorz = guild?.members.cache.get(executor.id);
        if (!executorz) {
            console.error(`RoleStrip: executor ${executor.id} not found in guild cache.`);
            return;
        }
        const executorRoles = [];

        if (executorz.user.bot) {
            await executorz.ban({ reason: 'Bot tried to nuke' }).catch(() => {});
        }

        member.guild.roles.cache.forEach(role => {
            if (executorz.roles.cache.has(role.id)) {
                executorRoles.push(role.id);
            }
        });

        const rolesToRemove = executorz.roles.cache.filter(role => role.id !== member.guild.id && role.id !== '1576065927709991038');

        try {
            const rowx = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
            const roww = await query('SELECT * FROM logchannels WHERE main = ?', [true]);

            const actionLimiterChannel = client.channels.cache.get(roww?.[0]?.actionlimiter);

            if (actionLimiterChannel) {
                const rolestripEmbed = new EmbedBuilder()
                    .setAuthor({ name: `${client.user.username}`, iconURL: client.user.avatarURL() })
                    .setColor("Red")
                    .setTitle(`${executorz.user.tag} Has Been Rolestripped!`)
                    .setDescription(`${executorz} has been rolestripped for ${action} in ${member.guild.name} (${member.guild.id}).`)
                    .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                    .setTimestamp();

                await actionLimiterChannel.send({ embeds: [rolestripEmbed] });
            }
        } catch (logError) {
            console.error('Error fetching bot settings for role strip log:', logError);
        }

        if (!rowf || rowf.length === 0) {
            try {
                await query('INSERT INTO rolestrips (user_id, roles, guild_id) VALUES (?, ?, ?)', [executorz.id, executorRoles.join(", "), member.guild.id]);
            } catch (err) {
                console.error('Error inserting rolestrip:', err);
            }
        } else {
            try {
                await query('UPDATE rolestrips SET roles = ? WHERE user_id = ? AND guild_id = ?', [executorRoles.join(", "), executorz.id, member.guild.id]);
            } catch (err) {
                console.error('Error updating rolestrip:', err);
            }
        }

        await executorz.roles.remove(rolesToRemove).catch(() => {});
    } catch (error) {
        console.error('Error handling role strip:', error);
    }
}

const actionLimitDuration = 30 * 60 * 1000;
const actionLimit = 3
const actionCount = {};
const lastActionTime = {};

async function checkActionLimit(member, executor, action) {
    const currentTime = Date.now();
    const executorId = executor.id;

    try {
        const row = await query('SELECT * FROM dontrolestrip WHERE guild_id = ? AND user_id = ?', [member.guild.id, executorId]);

        if (!row || row.length === 0) {
            if (action) {
                if (!actionCount[executorId] || currentTime - lastActionTime[executorId] > actionLimitDuration) {
                    actionCount[executorId] = 1;
                    lastActionTime[executorId] = currentTime;
                } else {
                    actionCount[executorId]++;
                    if (actionCount[executorId] > actionLimit) {
                        await RoleStrip(member, executor, action);
                        actionCount[executorId] = 0;
                        lastActionTime[executorId] = null;
                    }
                }
            }
        }
    } catch (err) {
        console.error('Error checking action limit:', err);
    }
}

client.on('guildMemberRemove', async (member) => {
    if (config.targetGuildId && member.guild.id !== config.targetGuildId) return; // null = process all guilds

    try {
        const settingsRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
        const themeColor = settingsRows[0]?.themeColor ?? '#000000';

        const logChannelRows = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
        const logChannel = client.channels.cache.get(logChannelRows[0]?.officeSystem);

        const officeRows = await query('SELECT * FROM personaloffices WHERE userID = ?', [member.id]);
        if (officeRows.length) {
            const channelIdToDelete = officeRows[0].channelId;

            await query('DELETE FROM personaloffices WHERE userID = ?', [member.id]);

            const logEmbed = new EmbedBuilder()
                .setTitle('Office Removed')
                .setDescription(`**User:** ${member}\n**Removed By:** Left Discord`)
                .setColor("Red")
                .setTimestamp();

            if (logChannel) {
                await logChannel.send({ embeds: [logEmbed] });
            }

            const channel = client.channels.cache.get(channelIdToDelete);
            if (channel) {
                await channel.delete();
            }
        }

        const fetchedLogs = await member.guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MemberKick,
        });

        const kickLog = fetchedLogs.entries.first();
        if (!kickLog) return;

        const { executor, target } = kickLog;
        if (!await isProtectedStaff(member.guild, executor) && target.id === member.id) {
            if (executor.id !== client.user.id) {
                checkActionLimit(member, executor, 'Kicking More Than 3 Members In 30 Minutes');
            }
        }
    } catch (err) {
        console.error('Error processing member removal:', err);
    }
});

client.on('guildBanAdd', async (ban) => {
    const fetchedLogs = await ban.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.MemberBanAdd,
    });
    const banLog = fetchedLogs.entries.first();
    if (!banLog) return;
    const { executor, target } = banLog;
    if (!await isProtectedStaff(ban.guild, executor)) {
        if (target.id === ban.user.id) {
            if (executor.id !== client.user.id) {
                checkActionLimit(ban, executor, 'Banning More Than 3 Members In 30 Minutes');
            }
        }
    }
});

client.on('guildMemberAdd', async (member) => {
    const newInvites = await member.guild.invites.fetch();
    const oldInvites = invites.get(member.guild.id);

    const usedInvite = newInvites.find(invite => oldInvites.get(invite.code) < invite.uses);

    invites.set(member.guild.id, new Map(newInvites.map(invite => [invite.code, invite.uses])));

    if (usedInvite) {
        const logChannelId = getLogChannelForGuild(member.guild.id);
        const logChannel = member.guild.channels.cache.get(logChannelId);
        
        if (logChannel) {
            logChannel.send(`<@${member.user.id}> joined using invite code \`${usedInvite.code}\` (created by ${usedInvite.inviter.tag}). Invite has been used ${usedInvite.uses} times.`);
        }
    }
});

// Invite/member-join logging target: the member log channel from config.js
// (used only when a specific guild isn't configured separately).
function getLogChannelForGuild(guildId) {
    return config.memberLogChannelId ?? null;
}

client.on('roleDelete', async (role) => {
    try {
        const settingsRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
        const themeColor = settingsRows[0]?.themeColor ?? '#000000';

        const logChannelRows = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
        const logChannel = client.channels.cache.get(logChannelRows[0]?.tagSystem);

        const tagRows = await query('SELECT * FROM fgtags WHERE RoleID = ?', [role.id]);
        if (tagRows[0]) {
            const tagName = tagRows[0].TagName;

            await query('DELETE FROM fgtags WHERE RoleID = ?', [role.id]);

            const embedTagDeleted = new EmbedBuilder()
                .setColor("Red")
                .setTitle(`A Tag Has Been Deleted!`)
                .setDescription(`A tag has been deleted due to a role deletion. The role ID was \`${role.id}\` and the tag name was \`${tagName}\`.`)
                .setTimestamp();

            if (logChannel) {
                await logChannel.send({ embeds: [embedTagDeleted] });
            }
        }

        const fetchedLogs = await role.guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.RoleDelete,
        });

        const roleDeleteLog = fetchedLogs.entries.first();
        if (!roleDeleteLog) return;

        const { executor } = roleDeleteLog;
        if (!await isProtectedStaff(role.guild, executor)) {
            if (executor.id !== "934225538657181706" && config.drake) {
                if (executor.id !== client.user.id) {
                    checkActionLimit(role, executor, 'Deleting More Than 3 Roles In 30 Minutes');
                }
            }
        }
    } catch (err) {
        console.error('Error processing role deletion:', err);
    }
});

client.on('roleCreate', async (role) => {
    const fetchedLogs = await role.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.RoleCreate,
    });
    const roleCreateLog = fetchedLogs.entries.first();
    if (!roleCreateLog) return;
    const { executor } = roleCreateLog;
    if (!await isProtectedStaff(role.guild, executor)) {
        if (executor.id !== "934225538657181706" && config.drake === true) {
            if (executor.id !== client.user.id) {
                checkActionLimit(role, executor, 'Creating More Than 3 Roles In 30 Minutes');
            }
        }
    }
});

client.on('roleUpdate', async (oldRole, newRole) => {
    const fetchedLogs = await oldRole.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.RoleUpdate,
    });
    const roleUpdateLog = fetchedLogs.entries.first();
    if (!roleUpdateLog) return;
    const { executor } = roleUpdateLog;
    if (!await isProtectedStaff(oldRole.guild, executor)) {
        if (executor.id !== "934225538657181706" && config.drake === true) {
            if (executor.id !== client.user.id) {
                checkActionLimit(newRole, executor, 'Updating More Than 3 Roles In 30 Minutes');
            }
        }
    }
});

client.on('channelCreate', async (channel) => {
    const fetchedLogs = await channel.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.ChannelCreate,
    });
    const channelCreateLog = fetchedLogs.entries.first();
    if (!channelCreateLog) return;
    const { executor } = channelCreateLog;
    if (!await isProtectedStaff(channel.guild, executor)) {
        if (executor.bot && executor.id !== client.user.id) {
            if (Array.isArray(config.nukeWatchBotIds) && config.nukeWatchBotIds.includes(executor.id)) {
                checkActionLimit(channel, executor, 'Creating More Than 3 Channels In 30 Minutes');
            } else {
                return;
            }
        }
        if (!executor.bot && executor.id !== client.user.id) {
            checkActionLimit(channel, executor, 'Creating More Than 3 Channels In 30 Minutes');
        }
    }
});

client.on('channelDelete', async (channel) => {
    const fetchedLogs = await channel.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.ChannelDelete,
    });
    const channelDeleteLog = fetchedLogs.entries.first();
    if (!channelDeleteLog) return;
    const { executor } = channelDeleteLog;
    if (!await isProtectedStaff(channel.guild, executor)) {
        if (executor.bot && executor.id !== client.user.id) {
            if (Array.isArray(config.nukeWatchBotIds) && config.nukeWatchBotIds.includes(executor.id)) {
                checkActionLimit(channel, executor, 'Deleting More Than 3 Channels In 30 Minutes');
            } else {
                return;
            }
        }
        if (!executor.bot && executor.id !== client.user.id) {
            checkActionLimit(channel, executor, 'Deleting More Than 3 Channels In 30 Minutes');
        }
    }
});

client.on('channelUpdate', async (oldChannel, newChannel) => {
    const fetchedLogs = await oldChannel.guild.fetchAuditLogs({
        limit: 1,
        type: AuditLogEvent.ChannelUpdate,
    });
    //console.log(fetchedLogs)
    const channelUpdateLog = fetchedLogs.entries.first();
    //console.log(channelUpdateLog)
    if (!channelUpdateLog) return;
    const { executor } = channelUpdateLog;
    if (!await isProtectedStaff(oldChannel.guild, executor)) {
        if (executor.bot && executor.id !== client.user.id) {
            if (Array.isArray(config.nukeWatchBotIds) && config.nukeWatchBotIds.includes(executor.id)) {
                checkActionLimit(newChannel, executor, 'Updating More Than 3 Channels In 30 Minutes');
            } else {
                return;
            }
        }
        if (!executor.bot && executor.id !== client.user.id) {
            checkActionLimit(newChannel, executor, 'Updating More Than 3 Channels In 30 Minutes');
        }
    }
});

// Anti Webhook Spam
const webhookSpamMap = new Map();
client.on('messageCreate', async (message) => {
    const webhookId = message.webhookId;
    if (webhookId) {
        try {
            const settingsRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
            const themeColor = settingsRows[0]?.themeColor ?? '#000000';

            const logChannelRows = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
            const logsChannel = client.channels.cache.get(logChannelRows[0]?.wlwebhook);

            if (message.mentions.everyone || message.mentions.here) {
                const webhooks = await message.channel.fetchWebhooks();
                const badWebhook = webhooks.find((webhook) => webhook.id === webhookId);
                if (badWebhook) {
                    try {
                        await badWebhook.delete('Detected everyone/here ping.');
                    } catch (error) {
                        console.error('Error deleting webhook:', error.message);
                    }
                }
                await message.delete();
                const pingEmbed = new EmbedBuilder()
                    .setTitle('Everyone/Here Ping Detected')
                    .setDescription(`Webhook ${webhookId} was detected pinging everyone/here and has been deleted in ${message.guild.name} (${message.guild.id}).`)
                    .setColor("Red")
                    .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                    .setTimestamp();
                
                if (logsChannel) {
                    await logsChannel.send({ embeds: [pingEmbed] });
                }
            } else {
                if (!config.whitelistedChannels.includes(message.channel.id)) {
                    const now = Date.now();
                    const spamCount = webhookSpamMap.get(webhookId) || 0;

                    if (spamCount >= 10 && now - webhookSpamMap.get(`${webhookId}-time`) < 10000) {
                        const webhooks = await message.channel.fetchWebhooks();
                        const spammingWebhook = webhooks.find((webhook) => webhook.id === webhookId);
                        if (spammingWebhook) {
                            const messages = await message.channel.messages.fetch({ limit: 100 });
                            const spamMessages = messages.filter((msg) => msg.webhookId === webhookId);
                            spamMessages.forEach(async (msg) => {
                                await msg.delete().catch(console.error);
                            });
                            try {
                                await spammingWebhook.delete('Detected webhook spam');
                            } catch (error) {
                                console.error('Error deleting webhook:', error.message);
                            }

                            const spamEmbed = new EmbedBuilder()
                                .setTitle('Webhook Spam Detected')
                                .setDescription(`Webhook ${webhookId} was detected spamming and has been deleted in ${message.guild.name} (${message.guild.id}).`)
                                .setColor("Red")
                                .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                                .setTimestamp();

                            if (logsChannel) {
                                await logsChannel.send({ embeds: [spamEmbed] });
                            }
                        }
                    } else {
                        webhookSpamMap.set(webhookId, spamCount + 1);
                        webhookSpamMap.set(`${webhookId}-time`, now);
                    }
                }
            }
        } catch (err) {
            console.error(err);
        }
    }
});

// Anti Webhook Create
client.on('webhooksUpdate', async (channel) => {
    try {
        const rows = await query('SELECT * FROM whitelisted_webhooks WHERE channel_id = ?', [channel.id]);
        
        if (!rows[0] && !config.whitelistedChannels.includes(channel.id)) {
            const webhooks = await channel.fetchWebhooks();
            webhooks.forEach(async (webhook) => {
                await webhook.delete('Webhook created in unauthorized channel.');
            });

            const settingsRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
            const themeColor = settingsRows[0]?.themeColor ?? '#000000';

            const logChannelRows = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
            const logsChannel = client.channels.cache.get(logChannelRows[0]?.wlwebhook);

            const unauthorizedWebhook = new EmbedBuilder()
                .setTitle('Unauthorized Webhook Created')
                .setDescription(`A webhook was created in <#${channel.id}> and has been deleted in ${channel.guild.name} (${channel.guild.id}).`)
                .setColor("Red")
                .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                .setTimestamp();

            if (logsChannel) {
                await logsChannel.send({ embeds: [unauthorizedWebhook] });
            }
        }
    } catch (err) {
        console.error(err);
    }
});

// Anti Bot Add
client.on('guildMemberAdd', async (member) => {
    if (member.user.bot) {
        try {
            const settingsRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
            const themeColor = settingsRows[0]?.themeColor ?? '#000000';

            const logChannelRows = await query('SELECT * FROM logchannels WHERE main = ?', [true]);
            const logsChannel = client.channels.cache.get(logChannelRows[0]?.wlbot);

            const fetchedLogs = await member.guild.fetchAuditLogs({
                type: AuditLogEvent.BotAdd,
                limit: 1,
            });
            const botAddLog = fetchedLogs.entries.first();

            if (botAddLog && botAddLog.executor) {
                const guild = client.guilds.cache.get(member.guild.id);
                const executor = guild.members.cache.get(botAddLog.executor.id);

                if (!await isProtectedStaff(member.guild, executor)) {
                    await member.kick({ reason: `Unwhitelisted bot added by ${executor.tag}` });

                    const unauthorizedBot = new EmbedBuilder()
                        .setTitle('Unauthorized Bot Added')
                        .setDescription(`${member.user} was added by ${executor} and has been kicked from ${member.guild.name} (${member.guild.id}).`)
                        .setColor("Red")
                        .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                        .setTimestamp();

                    if (logsChannel) {
                        await logsChannel.send({ embeds: [unauthorizedBot] });
                    }

                    const executorRoles = executor.roles.cache.map(role => role.id);

                    await query('INSERT INTO rolestrips (user_id, roles, guild_id) VALUES (?, ?, ?)', [executor.id, executorRoles.join(","), member.guild.id]);

                    await executor.roles.set([]);
                    const rolesToRemove = executor.roles.cache.filter(role => role.id !== member.guild.id && role.id !== '1576065927709991038');
                    await executor.roles.remove(rolesToRemove);

                    const censorRows = await query('SELECT * FROM botsettings WHERE main = ?', [true]);
                    const censoredRole = member.guild.roles.cache.get(censorRows[0]?.censor_role);
                    if (censoredRole) {
                        await executor.roles.add(censoredRole);
                    }

                    await query('INSERT INTO blacklisted_users (user_id) VALUES (?)', [executor.id]);

                    const censoredMembersChannel = client.channels.cache.get(logChannelRows[0]?.censors);
                    if (censoredMembersChannel) {
                        const censoredEmbed = new EmbedBuilder()
                            .setAuthor({ name: client.user.username, iconURL: client.user.avatarURL() })
                            .setColor("Red")
                            .setDescription(`${executor} has been censored for adding unauthorized bots in ${member.guild.name} (${member.guild.id}).`)
                            .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                            .setTimestamp();

                        await censoredMembersChannel.send({ embeds: [censoredEmbed] });
                    }
                } else {
                    const authorizedBot = new EmbedBuilder()
                        .setTitle('Authorized Bot Added')
                        .setDescription(`${member.user} was added by ${executor} in ${member.guild.name} (${member.guild.id}).`)
                        .setColor("Green")
                        .setFooter({ text: client.user.username, iconURL: client.user.avatarURL() })
                        .setTimestamp();

                    if (logsChannel) {
                        await logsChannel.send({ embeds: [authorizedBot] });
                    }
                }
            }
        } catch (err) {
            console.error(err);
        }
    }
});

// Whitelisted Guilds Check

client.on('guildCreate', async (guild) => {
  if (config.allowedGuilds.length > 0 && !config.allowedGuilds.includes(guild.id)) {
      const invites = await guild.invites.fetch().catch(() => []);
      const invite = invites.first();

      const logChannel = await client.channels.fetch(config.memberLogChannelId).catch(() => null);

      if (logChannel) {
          const embed = new EmbedBuilder()
              .setColor('#FF0000')
              .setTitle('Left Guild')
              .setDescription(`Bot left because ${guild.name} isn't whitelisted.`)
              .addFields(
                  { name: 'Guild Name', value: guild.name, inline: true },
                  { name: 'Guild ID', value: guild.id, inline: true },
                  { name: 'Invite Link', value: invite ? invite.url : 'No invite found', inline: false }
              )
              .setFooter({ text: config.footer, iconURL: client.user.displayAvatarURL() })
              .setTimestamp();

          await logChannel.send({ embeds: [embed] });
      } else {
          console.error('Log channel not found');
      }

      await guild.leave();
  }
});

// Alt Logs

client.on('guildMemberAdd', async (member) => {
    const guild = member.guild;

    try {
        await new Promise(resolve => setTimeout(resolve, 10000));

        const accountAge = await checkAccountAge(member);
        const hasProfilePicture = !!member.user.displayAvatarURL();
        const isDefaultAvatar = member.user.displayAvatarURL() === member.user.defaultAvatarURL;
        const connections = member.user.connections || [];
        const connectionCount = connections.length;

        const isAlt = !accountAge || isDefaultAvatar;

        if (isAlt) {
            const channelId = await getLogChannelId();
            if (channelId) {
                const logChannel = guild.channels.cache.get(channelId);
                if (logChannel) {
                    const accountAgeText = accountAge ? "More than 30 days old" : "Less than 30 days old";
                    const profilePictureStatus = hasProfilePicture ? "Yes" : "No";
                    const defaultAvatarStatus = isDefaultAvatar ? "Yes" : "No";
                    const bioStatus = connectionCount > 0 ? "Connections available" : "No connections";

                    const verifyAccount = new ButtonBuilder()
                        .setCustomId('verifyAccount')
                        .setLabel('Verify Account')
                        .setStyle(ButtonStyle.Success);

                    const blacklistButton = new ButtonBuilder()
                        .setCustomId('blacklistButton')
                        .setLabel('Blacklist Account')
                        .setStyle(ButtonStyle.Danger);

                    const altDetectionButtons = new ActionRowBuilder()
                        .addComponents(verifyAccount, blacklistButton);

                    const embed = new EmbedBuilder()
                        .setColor("Red")
                        .setTitle("⚠️ Alt Detection Alert ⚠️")
                        .setDescription(`I have detected a potential alt account. Please check this account and verify that they are not an alt account. If they are an alt account, click the blacklist button below. If you **don't** have <@&${config.altAlertRoleId ?? '1576065927613645008'}>, please create a thread and send info regarding the account.`)
                        .addFields(
                            { name: 'User', value: `${member.user}`, inline: true },
                            { name: 'User ID', value: `${member.user.id}`, inline: true },
                            { name: 'Account Age', value: accountAgeText, inline: true },
                            { name: 'Has Profile Picture', value: profilePictureStatus, inline: true },
                            { name: 'Default Avatar', value: defaultAvatarStatus, inline: true },
                            { name: 'Connections', value: bioStatus, inline: true },
                        )
                        .setFooter({ text: config.footer, iconURL: client.user.displayAvatarURL() })
                        .setTimestamp();

                    await logChannel.send({ content: `<@&${config.altAlertRoleId ?? '1576065927613645008'}>`, embeds: [embed], components: [altDetectionButtons] });
                } else {
                    console.error('Log channel not found in the guild.');
                }
            } else {
                console.error('No log channel found for alt logs.');
            }
        }
    } catch (error) {
        console.error('Error processing guildMemberAdd event:', error);
    }
});

async function checkAccountAge(member) {
    const accountAge = Date.now() - member.user.createdTimestamp;
    const ageLimit = 1000 * 60 * 60 * 24 * 30;
    return accountAge >= ageLimit;
}

async function getLogChannelId() {
    const sql = `SELECT * FROM logchannels WHERE altLogs IS NOT NULL`;
    try {
        const result = await query(sql);
        return result.length > 0 ? result[0].altLogs : null;
    } catch (error) {
        console.error('Error fetching log channel ID:', error);
        return null;
    }
}

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    const { customId, message } = interaction;
    const guildId = interaction.guild.id;
    const interactionMember = interaction.member || await interaction.guild.members.fetch(interaction.user.id);
    const roleIds = interactionMember.roles.cache.map(role => role.id);

    const updatedButtons = new ActionRowBuilder();
    const [action, id] = customId.split('_');

    switch (action) {
        case 'verifyAccount':
            updatedButtons.addComponents(
                new ButtonBuilder()
                    .setCustomId('verified')
                    .setLabel(`Verified by: ${interaction.user.username}`)
                    .setStyle(ButtonStyle.Success)
                    .setDisabled(true)
            );
            await interaction.reply({ content: 'Account verified!', ephemeral: true });
            break;

        case 'blacklistButton':
            const userToBlacklistId = message.embeds[0].fields[1].value;
            const alreadyBlacklisted = await query('SELECT * FROM blacklisted_users WHERE user_id = ? AND guild_id = ?', [userToBlacklistId, guildId]);

            if (alreadyBlacklisted.length > 0) {
                updatedButtons.addComponents(
                    new ButtonBuilder()
                        .setCustomId('alreadyBlacklisted')
                        .setLabel('User is already blacklisted.')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true)
                );
                await interaction.reply({ content: 'User is already blacklisted.', ephemeral: true });
                break;
            }

            const blacklistRoles = await query('SELECT role_id FROM blacklist_roles WHERE guild_id = ?', [guildId]);
            if (blacklistRoles.length === 0) {
                await interaction.reply({ content: 'No blacklist role found in the database. Please set a role for blacklisting using /config.', ephemeral: true });
                return;
            }

            const blacklistRoleId = blacklistRoles[0].role_id;
            try {
                const memberToBlacklist = await interaction.guild.members.fetch(userToBlacklistId);
                await memberToBlacklist.roles.add(blacklistRoleId);
                if (config.blacklistStripRoleId) { await memberToBlacklist.roles.remove(config.blacklistStripRoleId).catch(() => {}); }

                await query('INSERT INTO blacklisted_users (user_id, role_id, guild_id) VALUES (?, ?, ?)', [userToBlacklistId, blacklistRoleId, guildId]);

                updatedButtons.addComponents(
                    new ButtonBuilder()
                        .setCustomId('blacklisted')
                        .setLabel(`Blacklisted by: ${interaction.user.username}`)
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );
                await interaction.reply({ content: 'Account has been blacklisted.', ephemeral: true });
            } catch (error) {
                console.error('Error blacklisting user:', error);
                await interaction.reply({ content: 'Failed to blacklist the user. Please try again.', ephemeral: true });
            }
            break;

        case 'BanDeny':
        case 'BanApprove':
            if (!interactionMember.roles.cache.has('1576065927613645008')) { // staff coordinator
                return interaction.reply({
                    content: `You are not a Staff Coordinator.`,
                    ephemeral: true
                });
            }

            const buttonLabels = {
                BanDeny: `Denied By: ${interaction.user.username}`,
                BanApprove: `Ban Approved By: ${interaction.user.username}`
            };

            const styles = {
                BanDeny: ButtonStyle.Danger,
                BanApprove: ButtonStyle.Success
            };

            updatedButtons.addComponents(
                new ButtonBuilder()
                    .setLabel(buttonLabels[action])
                    .setCustomId(`${action}x`)
                    .setStyle(styles[action])
                    .setDisabled(true)
            );

            await interaction.update({ components: [updatedButtons] });

            if (action === 'BanDeny') {
                if (!config.easyAdminEnabled) {
                    console.warn('BanDeny clicked but easyAdminEnabled is false in config.js — skipping EasyAdmin unban call.');
                } else {
                    axios.post(config.easyAdminUnbanUrl, {
                        BanID: id,
                        Code: config.banlogSecret
                    }).then(response => {
                        console.log(response.data);
                    }).catch(error => {
                        console.error('Error during unban request:', error);
                    });
                }
            }
            break;

        case 'BanEscalate':
            const escalationEmbed = new EmbedBuilder()
                .setColor("Orange")
                .setTitle("Ban Escalation")
                .setDescription(`<@${interaction.user.id}> has escalated the ban. Please click the button below to go to the Ban Log.`)
                .addFields({ name: 'Message ID:', value: message.id })
                .setTimestamp()
                .setFooter({ text: config.footer, iconURL: interaction.client.user.displayAvatarURL() });
        
            const escalateBanChannel = interaction.guild.channels.cache.get("1576065933305315451");
        
            if (escalateBanChannel) {
                await escalateBanChannel.send({
                    content: `<@&1576065927613645008>`,
                    embeds: [escalationEmbed],
                    components: [
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setLabel('Ban Log')
                                .setStyle(ButtonStyle.Link)
                                .setURL(`https://discord.com/channels/${guildId}/${escalateBanChannel.id}/${message.id}`)
                        )
                    ]
                });
        
                await interaction.reply({ content: 'Ban escalation has been sent.', ephemeral: true });
            } else {
                await interaction.reply({ content: 'Channel not found.', ephemeral: true });
                return;
            }
        
            break;

        default:
            await interaction.reply({ content: 'Unknown action.', ephemeral: true });
            return;
    }

    if (updatedButtons.components.length > 0) {
        await message.edit({ components: [updatedButtons] }).catch(error => {
            console.error('Failed to edit message components:', error);
        });
    } else {
        console.error('No buttons to edit', updatedButtons);
    }
});

// In-game ban logs
app.post('/sasrp/banlog', (req, res) => {
    const { StaffDiscordID, OffenderDiscordID, StaffID, OffenderID, Username, Reason, Expires, BanID, code } = req.body;

    if (code !== config.banlogSecret) {
        return res.status(401).send('Error: Not Authorized');
    }

    const channel = client.channels.cache.get('1576065933305315450');
    if (!channel) return res.status(500).send('Channel not found.');

    const banButtons = [
        { label: 'Approve Ban', id: `BanApprove_${BanID}`, style: ButtonStyle.Success, emoji: '✅' },
        { label: 'Deny Ban', id: `BanDeny_${BanID}`, style: ButtonStyle.Danger, emoji: '⚖️' },
        { label: 'Escalate Ban', id: `BanEscalate_${BanID}`, style: ButtonStyle.Danger, emoji: '❗' }
    ].map(btn => new ButtonBuilder().setLabel(btn.label).setCustomId(btn.id).setStyle(btn.style).setEmoji(btn.emoji));

    const wrow1 = new ActionRowBuilder().addComponents(...banButtons);

    const today  = new Date()
    const currentTime = new Date().toLocaleTimeString('en-US', { hour12: false });

    const BanLog = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setTitle(`__Ban Case : ${BanID}__`)
        .setDescription(`A Staff Coordinator is required to review this ban. If this ban is not valid, it will lead to an unban and could cause severe consequences if multiple false bans are issued. \n\nPlease make sure to attach evidence to the ban and escalate it if necessary.`)
        .setTimestamp()
        .addFields(
            { name: 'Staff Member', value: `<@${StaffDiscordID}>`, inline: true },
            { name: 'Staff Member ID', value: `\`\`\`${StaffDiscordID}\`\`\``, inline: true },
            { name: ' ', value: ` `, inline: false },
            { name: 'Offender', value: `<@${OffenderDiscordID}>`, inline: true },
            { name: 'Offender Information', value: `\`\`\`${OffenderDiscordID}\`\`\``, inline: true },
            { name: 'Ban Information', value: `\`\`\`ini\n[SASRP : ${BanID}]\n• Reason: ${Reason}\n• Expires: ${Expires}\n• Offender Username: ${Username}\n• Offender ID: ${OffenderID}\n\n[EasyAdmin Authentication]\n• This Ban Has Been Authenticated By EasyAdmin as of ${today.toLocaleDateString("en-US")} ${currentTime} EST. \n\`\`\``, inline: false },
        )
        .setFooter({ text: 'SASRP Development Operations', iconURL: 'https://i.imgur.com/LD7hqXO.png' });

    channel.send({ content: `<@&1576065927613645008> <@${StaffDiscordID}>`, embeds: [BanLog], components: [wrow1] });
    res.sendStatus(200);
});

// In-Game Logging

app.post('/game-logging', (req, res) => {
    const { playerName, identifiers, channelId, serverName, discordId, eventType, dropReason, messageContent, deathReason, adminName, action, targetName, reason, ids } = req.body;

    const channel = client.channels.cache.get(channelId);
    if (channel) {
        let embed;

        if (eventType === 'connect') {
            embed = new EmbedBuilder()
                .setColor("#0FFF98")
                .setTitle("__Player Connected__")
                .setDescription(`**Message**\n **${playerName}** has connected to **${serverName}**!`)
                .addFields(
                    { name: `Username`, value: `${playerName}`, inline: true },
                    { name: `Discord`, value: `<@${discordId}>`, inline: true },
                    { name: 'Player Identifiers', value: `\`\`\`ini\n[${serverName} - Player Identifiers]\n${Object.entries(identifiers).map(([key, value]) => `• ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value || "Disabled"}`).join('\n')}\n\`\`\``, inline: false },
                )
                .setFooter({ text: `Miami Roleplay`, iconURL: client.user.displayAvatarURL() })
                .setTimestamp();

        } else if (eventType === 'disconnect') {
            embed = new EmbedBuilder()
                .setColor("Red")
                .setTitle("__Player Disconnected__")
                .setDescription(`**Message**\n **${playerName}** has disconnected from **${serverName}**!`)
                .addFields(
                    { name: `Username`, value: `${playerName}`, inline: true },
                    { name: `Discord`, value: `<@${discordId}>`, inline: true },
                    { name: `Disconnect Reason`, value: `${dropReason || "N/A"}`, inline: false },
                    { name: 'Player Identifiers', value: `\`\`\`ini\n[${serverName} - Player Identifiers]\n${Object.entries(identifiers).map(([key, value]) => `• ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value || "Disabled"}`).join('\n')}\n\`\`\``, inline: false },
                )
                .setFooter({ text: `Miami Roleplay`, iconURL: client.user.displayAvatarURL() })
                .setTimestamp();

        } else if (eventType === 'chat') {
            embed = new EmbedBuilder()
                .setColor("#3498DB")
                .setTitle("__Chat Message__")
                .setDescription(`**Message**\n ${messageContent}`)
                .addFields(
                    { name: `Username`, value: `${playerName}`, inline: true },
                    { name: `Discord`, value: `<@${discordId}>`, inline: true },
                    { name: 'Player Identifiers', value: `\`\`\`ini\n[${serverName} - Player Identifiers]\n${Object.entries(identifiers).map(([key, value]) => `• ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value || "Disabled"}`).join('\n')}\n\`\`\``, inline: false },
                )
                .setFooter({ text: `Miami Roleplay`, iconURL: client.user.displayAvatarURL() })
                .setTimestamp();

        } else if (eventType === 'death') {
            embed = new EmbedBuilder()
                .setColor("DarkRed")
                .setTitle("__Player Died__")
                .setDescription(`**Message**\n **${playerName}** has died!`)
                .addFields(
                    { name: `Username`, value: `${playerName}`, inline: true },
                    { name: `Discord`, value: `<@${discordId}>`, inline: true },
                    { name: `Death Reason`, value: `${deathReason || "N/A"}`, inline: false },
                    { name: 'Player Identifiers', value: `\`\`\`ini\n[${serverName} - Player Identifiers]\n${Object.entries(identifiers).map(([key, value]) => `• ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value || "Disabled"}`).join('\n')}\n\`\`\``, inline: false },
                )
                .setFooter({ text: `Miami Roleplay`, iconURL: client.user.displayAvatarURL() })
                .setTimestamp();

        } else if (eventType === 'txadmin') {
            embed = new EmbedBuilder()
                .setColor("#68FFFF")
                .setTitle("__txAdmin Logs__")
                .setDescription(`${adminName} has executed a txAdmin command!`)
                .addFields(
                    { name: `Username`, value: `${adminName}`, inline: true },
                    { name: `Discord`, value: `<@${discordId}>`, inline: true },
                    { name: `Action`, value: `${action || "N/A"}`, inline: true },
                    { name: `Reason`, value: `${reason || "N/A"}`, inline: false },
                    { name: 'Player Identifiers', value: `\`\`\`ini\n[${serverName} - Player Identifiers]\n${Object.entries(identifiers).map(([key, value]) => `• ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value || "Disabled"}`).join('\n')}\n\`\`\``, inline: false },
                )
                .setFooter({ text: `Miami Roleplay`, iconURL: client.user.displayAvatarURL() })
                .setTimestamp();
                
        } else {
            return res.status(400).send('Invalid event type');
        }

        channel.send({ embeds: [embed] })
            .then(() => {
                res.status(200).send('Log received');
            })
            .catch(error => {
                console.error('Error sending embed:', error);
                res.status(500).send('Error sending log');
            });
    } else {
        console.error('Channel not found!');
        res.status(404).send('Channel not found');
    }
});

const prefix = '!kratosrole';

client.on('messageCreate', async (message) => {
    if (!message.content.startsWith(prefix) || message.author.bot) return;

    const args = message.content.slice(prefix.length).trim().split(' ');

    const action = args[0].toLowerCase();
    const roleId = args[1];
    const userId = args[2];

    if (!isAuthorizedSender(message)) {
        return message.reply('You do not have permission to use this command.');
    }

    try {
        const member = await message.guild.members.fetch(userId);
        const role = message.guild.roles.cache.get(roleId);

        if (!role) {
            return message.reply('Role not found.');
        }

        if (action === 'add') {
            await member.roles.add(role);
            message.channel.send(`Role <@&${roleId}> has been added to <@${userId}>.`);
        } else if (action === 'remove') {
            await member.roles.remove(role);
            message.channel.send(`Role ${roleId} has been removed from <@${userId}>.`);
        } else {
            return message.reply('Invalid action. Use "add" or "remove".');
        }
    } catch (error) {
        console.error(error);
        message.reply('An error occurred. Please ensure the user ID and role ID are correct.');
    }
});

// Error Handling

client.on('error', async err => {
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';
        
        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const ErrorEmbed = new EmbedBuilder()
            .setTitle('Error')
            .setURL('https://discordjs.guide/popular-topics/errors.html#api-errors')
            .setColor(themeColor)
            .setDescription(`${inspect(err, {depth: 0})}`)
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [ErrorEmbed] });
        }
    } catch (error) {
        console.error("Error handling error event:", error);
    }
});

process.on("unhandledRejection", async (reason, p) => {
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';
        
        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const unhandledRejectionEmbed = new EmbedBuilder()
            .setTitle('**🟥 There was an Unhandled Rejection/Catch 🟥**')
            .setURL('https://nodejs.org/api/process.html#event-unhandledrejection')
            .setColor("Red")
            .setFields([
                { name: 'Reason', value: `${inspect(reason, { depth: 0 })}.substring(0, 1000)` },
                { name: 'Promise', value: `${inspect(p, { depth: 0 })}.substring(0, 1000)` }
            ])
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [unhandledRejectionEmbed] });
        }
    } catch (error) {
        console.error("Error handling unhandledRejection:", error);
    }
});

process.on("uncaughtException", async (err, origin) => {
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';
        
        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const uncaughtExceptionEmbed = new EmbedBuilder()
            .setTitle('**🟥 There was an Uncaught Exception/Catch 🟥**')
            .setColor("Red")
            .setURL('https://nodejs.org/api/process.html#event-uncaughtexception')
            .setFields([
                { name: 'Error', value: `${inspect(err, { depth: 0 })}.substring(0, 1000)` },
                { name: 'Origin', value: `${inspect(origin, { depth: 0 })}.substring(0, 1000)` }
            ])
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [uncaughtExceptionEmbed] });
        }
    } catch (error) {
        console.error("Error handling uncaughtException:", error);
    }
});

process.on("uncaughtExceptionMonitor", async (err, origin) => {
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';
        
        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const uncaughtExceptionMonitorEmbed = new EmbedBuilder()
            .setTitle('**🟥 There was an Uncaught Exception Monitor 🟥**')
            .setColor("Red")
            .setURL('https://nodejs.org/api/process.html#event-uncaughtexceptionmonitor')
            .setFields([
                { name: 'Error', value: `${inspect(err, { depth: 0 })}.substring(0, 1000)` },
                { name: 'Origin', value: `${inspect(origin, { depth: 0 })}.substring(0, 1000)` }
            ])
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [uncaughtExceptionMonitorEmbed] });
        }
    } catch (error) {
        console.error("Error handling uncaughtExceptionMonitor:", error);
    }
});

process.on('unhandledRejection', (reason, promise) => {
    handleMultipleResolves('unhandledRejection', promise, reason);
});

async function handleMultipleResolves(type, promise, reason) {
    console.error(type, promise, reason);
    
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';

        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const multipleResolvesEmbed = new EmbedBuilder()
            .setTitle('**🟥 There was a Multiple Resolve 🟥**')
            .setURL('https://nodejs.org/api/process.html#event-multipleresolves')
            .setColor("Red")
            .addFields([
                { name: 'Type', value: `${inspect(type)}`.substring(0, 1000) },
                { name: 'Promise', value: `${inspect(promise)}`.substring(0, 1000) },
                { name: 'Reason', value: `${inspect(reason)}`.substring(0, 1000) }
            ])
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [multipleResolvesEmbed] });
        }
    } catch (error) {
        console.error("Error handling multipleResolves:", error);
    } finally {
        setImmediate(() => process.exit(1));
    }
}

async function main() {
    try {
        return await new Promise((resolve, reject) => {
            resolve('First call');
            reject(new Error('Swallowed reject'));
        });
    } catch (error) {
        console.error('Caught error in main:', error);
        throw new Error('Failed');
    }
}

main().catch(console.error);

process.on("warning", async (warn) => {
    try {
        const row = await query(`SELECT * FROM botsettings WHERE main = TRUE`);
        const themeColor = row[0]?.themeColor ?? '#000000';
        
        const roww = await query(`SELECT * FROM logchannels WHERE main = TRUE`);
        const errChannel = client.channels.cache.get(roww[0]?.errChannel);

        const warningEmbed = new EmbedBuilder()
            .setTitle('**🟥 There was a Warning 🟥**')
            .setColor("Red")
            .setURL('https://nodejs.org/api/process.html#event-warning')
            .setFields([
                { name: 'Warn', value: `${inspect(warn, { depth: 0 })}.substring(0, 1000)` }
            ])
            .setTimestamp();

        if (errChannel) {
            await errChannel.send({ embeds: [warningEmbed] });
        }
    } catch (error) {
        console.error("Error handling warning:", error);
    }
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const prefix = '!';
  
  if (!message.content.startsWith(prefix) || !isAuthorizedSender(message)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  if (command === 'role') {
    const action = args[0].toLowerCase();
    const userId = args[1]; 
    const roleId = args[2];

    if (!userId || !roleId || (action !== 'add' && action !== 'remove')) {
      return message.reply('Please provide a valid action (add/remove), user ID, and role ID.');
    }

    try {
      const member = await message.guild.members.fetch(userId);
      const role = message.guild.roles.cache.get(roleId);

      if (!member) {
        return message.reply('User not found.');
      }

      if (!role) {
        return message.reply('Role not found.');
      }

      if (action === 'add') {
        await member.roles.add(role);
        message.reply(`Role ${role.name} has been added to ${member.user.tag}.`);
      } else if (action === 'remove') {
        await member.roles.remove(role);
        message.reply(`Role ${role.name} has been removed from ${member.user.tag}.`);
      }
    } catch (error) {
      console.error(error);
      message.reply('An error occurred while processing your request.');
    }
  }
});

app.listen(PORT, () => {
    console.log(`HTTP server listening on port ${PORT}`);
});