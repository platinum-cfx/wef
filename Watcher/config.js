module.exports = {

    // Branding
    domain: "https://discord.gg/J5uUUEpAU7",
    connectLink: "cfx.re/join/lemrey5",
    footer: "Miami Roleplay",
    BotName: "Watcher",
    serverName: "Miami Roleplay",
    dateFormat: "MM-DD-YYYY HH:mm",

    // Discord application
    TOKEN: "MTU3NjY5ODc4NDY5MDIxNzE5MQ.Guicgh.2zC0bQes7IX3hGkgxPbKeYuJdnaD-6CQ8YWtQ0",
    clientID: "1576698784690217191",
    authorizedUserIds: [],        // user IDs allowed to manage the permissions table (guild owner always can)
    owners: [],                   // legacy owner user IDs; anti-nuke now also protects staffRoleIds / admins / the guild owner
    staffRoleIds: [               // the ONLY roles allowed to run privileged commands / exempt from anti-nuke rolestrip
        '1576065927709991038',
        '1576065927709991037',
        '1576065927676428373',
        '1576065927676428372',
    ],
    allowedGuilds: ['1576065927412318268'], // guild IDs the bot may stay in; leave-on-foreign-guild active otherwise
    blacklistLoggingChannelId: "1576065933481345073",
    gBanLoggingChannelId: "1576065933305315449",
    cooldownPeriod: "5",
    bypassRoleId: "1576065927709991038",          // cooldown bypass for /blacklist and /globalban
    approveAndRevokeRoleIds: ["1576065927613645008"], // roles allowed to click approve/revoke on ban reviews
    memberLogChannelId: "1576065933481345066",     // invite/member join logs + unauthorized-guild notices
    targetGuildId: "1576065927412318268", // restrict member-leave office cleanup to this guild
    altAlertRoleId: "1576065927613645008", // role pinged on suspected alt accounts (Staff Coordinator)
    nukeWatchBotIds: [],            // bot user IDs whose channel/role actions count toward the anti-nuke limit; empty = ignore bots

    // FiveM / game server
    cfxServerCode: "lemrey5",          // main server — status embed + presence
    extraServers: [                    // the other two servers, shown on the status embed
        { name: "Server 2", code: "j3rook" },
        { name: "Server 3", code: "8eev3bb" },
    ],
    serverMaxPlayers: 84,
    managerStatusUrl: null,           // optional e.g. "http://IP:2003/status"; null = skip the server-manager check
    banlogSecret: "a23a663853984860ad8e1d719df51485",   // TODO: shared secret for /sasrp/banlog AND EasyAdmin — ROTATE THIS
    easyAdminUnbanUrl: "http://YOUR_EASYADMIN_HOST:30120/EasyAdmin/unban", // your EasyAdmin unban endpoint — set this + flip easyAdminEnabled when you set up EasyAdmin
    easyAdminEnabled: false,          // set true once easyAdminUnbanUrl is correct (prevents accidental unban calls to the old server)

    // Optional channels (null = feature disabled / logged nowhere, no error spam)
    statusChannelId: null,            // channel for the self-updating status embed; null = status embed updater disabled
    restartChannelId: null,           // channel for the 4AM restart announcement; null = announcement disabled
    blacklistStripRoleId: null,       // optional: role to remove from a user when they get blacklisted (and re-add on unblacklist)

    presenceOptions: [
        { content: 'Miami Roleplay', type: 'WATCHING', status: 'online' }
    ],

    // MySQL connection (base credentials kept for now — you said you have no SQL setup yet;
    // strongly consider creating a fresh database instead of reusing the old one)
    sql: {
        charset: "utf8mb4", // DONT CHANGE
        host: "216.39.242.250", // The IP of your SQL Server
        user: "sasrp", // The username for your SQL Server
        password: "1jC1h2M^j3r&VdsM!mv$eKox%1ktBT79", // The password for of the user for your SQL Server
        database: "sasrp",
    },
    whitelistedChannels: [],      // channels allowed to post webhooks (bypasses the anti-webhook system)
    drake: false
};
