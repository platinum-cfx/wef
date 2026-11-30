-- Watcher bot database schema
-- Import with:  mysql -u <user> -p < install.sql
-- (create the database first:  CREATE DATABASE sasrp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;)
--
-- NOTE: After importing, you MUST update the seeded botsettings / logchannels rows
--       with your own channel / category / role IDs or most log output will silently
--       go nowhere. See README.md for details.

CREATE TABLE IF NOT EXISTS globalbans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  userid VARCHAR(255) NOT NULL,
  reason TEXT,
  staffMember VARCHAR(255),
  dateIssued VARCHAR(50),
  appealable TINYINT(1) DEFAULT 0,
  UNIQUE KEY uq_globalbans_userid (userid)
);

CREATE TABLE IF NOT EXISTS muted_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    guild_id VARCHAR(50) NOT NULL,
    unmute_time DATETIME NOT NULL,
    role_id VARCHAR(50) NOT NULL DEFAULT 'default_role_id'
);

CREATE TABLE IF NOT EXISTS warnings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    guild_id VARCHAR(255),
    user_id VARCHAR(255),
    user_tag VARCHAR(255),
    executer_id VARCHAR(255),
    executer_tag VARCHAR(255),
    reason TEXT
);

CREATE TABLE IF NOT EXISTS WelcomeSystem (
    GuildID VARCHAR(50) PRIMARY KEY,
    ChannelID VARCHAR(50),
    Message TEXT,
    Reaction VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    AssignedRoleID VARCHAR(50),
    Image VARCHAR(220)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS whitelist (
    id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (id, guild_id)
);

CREATE TABLE IF NOT EXISTS permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    guild_id VARCHAR(255) NOT NULL,
    role_id VARCHAR(255),
    mod_permissions BOOLEAN DEFAULT FALSE,
    role_permissions BOOLEAN DEFAULT FALSE,
    rolestrip_permissions BOOLEAN DEFAULT FALSE,
    unrolestrip_permissions BOOLEAN DEFAULT FALSE,
    unblacklist_permissions BOOLEAN DEFAULT FALSE,
    blacklist_permissions BOOLEAN DEFAULT FALSE,
    unban_permissions BOOLEAN DEFAULT FALSE,
    ban_permissions BOOLEAN DEFAULT FALSE,
    globalkick_permissions BOOLEAN DEFAULT FALSE,
    globalnick_permissions BOOLEAN DEFAULT FALSE,
    globalunban_permissions BOOLEAN DEFAULT FALSE,
    globalban_permissions BOOLEAN DEFAULT FALSE,
    owner_permissions BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS blacklist_roles (
    role_id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (role_id, guild_id)
);

-- role_id / guild_id have defaults so the bot can insert a bare user_id row (used when censoring).
CREATE TABLE IF NOT EXISTS blacklisted_users (
    user_id VARCHAR(255) NOT NULL,
    role_id VARCHAR(255) NOT NULL DEFAULT '',
    guild_id VARCHAR(255) NOT NULL DEFAULT '',
    PRIMARY KEY (user_id, role_id, guild_id)
);

CREATE TABLE IF NOT EXISTS StickyMessages (
    ChannelID VARCHAR(50) PRIMARY KEY,
    Message TEXT,
    MaxCount INT,
    LastMessageID VARCHAR(50),
    CurrentCount INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cached_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    roles TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reaction_roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    guild_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    label TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    description TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    emoji TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    role_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS verify_settings (
    guild_id VARCHAR(255) NOT NULL,
    channel_id VARCHAR(255) NOT NULL,
    verify_role_id VARCHAR(255) NOT NULL,
    unverify_role_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (guild_id)
);

-- ============================================================
-- Tables the original install.sql was missing but the code needs.
-- ============================================================

-- One row with main = TRUE holds the bot-wide settings.
CREATE TABLE IF NOT EXISTS botsettings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    main BOOLEAN NOT NULL DEFAULT TRUE,
    guildID VARCHAR(50) DEFAULT NULL,              -- main guild ID (used by /rolestrip)
    themeColor VARCHAR(20) DEFAULT '#24b4f2',      -- embed color used across the bot
    statusmessageid VARCHAR(50) DEFAULT NULL,      -- ID of the status embed message (auto-updated by the bot)
    censor_role VARCHAR(50) DEFAULT NULL,          -- role given to users censored by the anti-nuke system
    officeCategory VARCHAR(50) DEFAULT NULL,       -- category for /office voice channels
    managementCategory VARCHAR(50) DEFAULT NULL    -- category for /office management channels
);

-- One row with main = TRUE holds the log channel IDs. Any NULL channel is simply skipped by the bot.
CREATE TABLE IF NOT EXISTS logchannels (
    id INT AUTO_INCREMENT PRIMARY KEY,
    main BOOLEAN NOT NULL DEFAULT TRUE,
    errChannel VARCHAR(50) DEFAULT NULL,      -- errors / unhandled rejections
    officeSystem VARCHAR(50) DEFAULT NULL,    -- /office create / delete logs
    rolestrip VARCHAR(50) DEFAULT NULL,       -- /rolestrip and /unrolestrip logs
    tagSystem VARCHAR(50) DEFAULT NULL,       -- deleted "fgtag" role logs
    actionlimiter VARCHAR(50) DEFAULT NULL,   -- anti-nuke (rolestrip) alert channel
    censors VARCHAR(50) DEFAULT NULL,         -- anti-nuke (censored users) channel
    wlwebhook VARCHAR(50) DEFAULT NULL,       -- unauthorized webhook-created logs
    wlbot VARCHAR(50) DEFAULT NULL,           -- unauthorized bot-added logs
    altLogs VARCHAR(50) DEFAULT NULL          -- alt-account detection logs
);

CREATE TABLE IF NOT EXISTS rolestrips (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    roles TEXT NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS personaloffices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userID VARCHAR(255) NOT NULL,
    channelId VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS fgtags (
    id INT AUTO_INCREMENT PRIMARY KEY,
    RoleID VARCHAR(255) NOT NULL,
    TagName VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_fgtags_role (RoleID)
);

CREATE TABLE IF NOT EXISTS whitelisted_webhooks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    channel_id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_whitelisted_webhook_channel (channel_id)
);

-- Users exempted from the anti-nuke rolestrip system.
CREATE TABLE IF NOT EXISTS dontrolestrip (
    id INT AUTO_INCREMENT PRIMARY KEY,
    guild_id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_dontrolestrip (guild_id, user_id)
);

-- Seed rows so the bot has something to read on first boot.
-- Pre-filled for Miami Roleplay (guild 1576065927412318268):
--   rolestrip logs      = 1576065933481345072
--   office logs         = 1576065933305315454
--   alt account logs    = 1576065933481345065
--   botsettings.guildID = 1576065927412318268
--   permissions         = the 4 staff roles granted full permissions
-- Still to set manually:
--   UPDATE logchannels SET errChannel='...', actionlimiter='...', censors='...' WHERE main = TRUE;
-- If you already imported install.sql before receiving this file, re-run the UPDATEs below.
-- ============================================================

INSERT INTO botsettings (main, themeColor, censor_role, guildID)
SELECT TRUE, '#24b4f2', '1576065927613645009', '1576065927412318268'
WHERE NOT EXISTS (SELECT 1 FROM botsettings WHERE main = TRUE);

-- Keep these in sync when this file is re-imported.
UPDATE botsettings SET censor_role = '1576065927613645009', guildID = '1576065927412318268' WHERE main = TRUE;

INSERT INTO logchannels (main, altLogs, officeSystem, rolestrip)
SELECT TRUE, '1576065933481345065', '1576065933305315454', '1576065933481345072'
WHERE NOT EXISTS (SELECT 1 FROM logchannels WHERE main = TRUE);

UPDATE logchannels SET altLogs = '1576065933481345065', officeSystem = '1576065933305315454', rolestrip = '1576065933481345072' WHERE main = TRUE;

-- Grant full permissions to the 4 Miami Roleplay staff roles (only they can use the bot's commands).
-- Safe to re-run: each insert is skipped if that role already has a permissions row for this guild.
INSERT INTO permissions (guild_id, role_id, mod_permissions, role_permissions, rolestrip_permissions, unrolestrip_permissions, unblacklist_permissions, blacklist_permissions, unban_permissions, ban_permissions, globalkick_permissions, globalnick_permissions, globalunban_permissions, globalban_permissions, owner_permissions) SELECT '1576065927412318268', '1576065927709991038', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE guild_id = '1576065927412318268' AND role_id = '1576065927709991038');
INSERT INTO permissions (guild_id, role_id, mod_permissions, role_permissions, rolestrip_permissions, unrolestrip_permissions, unblacklist_permissions, blacklist_permissions, unban_permissions, ban_permissions, globalkick_permissions, globalnick_permissions, globalunban_permissions, globalban_permissions, owner_permissions) SELECT '1576065927412318268', '1576065927709991037', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE guild_id = '1576065927412318268' AND role_id = '1576065927709991037');
INSERT INTO permissions (guild_id, role_id, mod_permissions, role_permissions, rolestrip_permissions, unrolestrip_permissions, unblacklist_permissions, blacklist_permissions, unban_permissions, ban_permissions, globalkick_permissions, globalnick_permissions, globalunban_permissions, globalban_permissions, owner_permissions) SELECT '1576065927412318268', '1576065927676428373', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE guild_id = '1576065927412318268' AND role_id = '1576065927676428373');
INSERT INTO permissions (guild_id, role_id, mod_permissions, role_permissions, rolestrip_permissions, unrolestrip_permissions, unblacklist_permissions, blacklist_permissions, unban_permissions, ban_permissions, globalkick_permissions, globalnick_permissions, globalunban_permissions, globalban_permissions, owner_permissions) SELECT '1576065927412318268', '1576065927676428372', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE guild_id = '1576065927412318268' AND role_id = '1576065927676428372');
