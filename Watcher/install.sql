CREATE TABLE global_bans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  reason TEXT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE muted_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    guild_id VARCHAR(50) NOT NULL,
    unmute_time DATETIME NOT NULL,
    role_id VARCHAR(50) NOT NULL DEFAULT 'default_role_id'
);

CREATE TABLE warnings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    guild_id VARCHAR(255),
    user_id VARCHAR(255),
    user_tag VARCHAR(255),
    executer_id VARCHAR(255),
    executer_tag VARCHAR(255),
    reason TEXT
);

CREATE TABLE WelcomeSystem (
    GuildID VARCHAR(50) PRIMARY KEY,
    ChannelID VARCHAR(50),
    Message TEXT,
    Reaction VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    AssignedRoleID VARCHAR(50),
    Image VARCHAR(220)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE whitelist (
    id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (id, guild_id)
);

CREATE TABLE permissions (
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

CREATE TABLE blacklist_roles (
    role_id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (role_id, guild_id)
);

CREATE TABLE blacklisted_users (
    user_id VARCHAR(255) NOT NULL,
    role_id VARCHAR(255) NOT NULL,
    guild_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (user_id, role_id, guild_id)
);

CREATE TABLE StickyMessages (
    ChannelID VARCHAR(50) PRIMARY KEY,
    Message TEXT,
    MaxCount INT,
    LastMessageID VARCHAR(50),
    CurrentCount INT DEFAULT 0
);

CREATE TABLE cached_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    roles TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reaction_roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    guild_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    label TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    description TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    emoji TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    role_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE verify_settings (
    guild_id VARCHAR(255) NOT NULL,
    channel_id VARCHAR(255) NOT NULL,
    verify_role_id VARCHAR(255) NOT NULL,
    unverify_role_id VARCHAR(255) NOT NULL,
    PRIMARY KEY (guild_id)
);