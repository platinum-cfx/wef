# Watcher

Watcher is a Discord moderation/utility bot (discord.js v14) for **Miami Roleplay**: global bans, blacklists, rolestrips, welcome messages, offices, sticky messages, reaction roles, verify, an anti-webhook/anti-bot/anti-nuke system, an express HTTP endpoint for in-game ban logs, and a self-updating status embed.

## Status of this repo

The code was recently audited and repaired. What was broken and is now fixed:

- **`src/database.js`** – connections from the pool were never returned when a query failed (connection leak → pool exhaustion). Now released in a `finally` block.
- **`src/index.js`** – `RoleStrip()` and `checkActionLimit()` (the anti-nuke system) called `query()` with callbacks, but `query()` only returns a promise. That code **silently never ran**. Rewritten as async/await.
- **`src/index.js`** – bot startup and the command/event loaders used paths relative to the current working directory (bot only worked when launched from a specific folder) and assigned to implicit globals (`for (file of ...)`). Now uses absolute, static requires; the bot can be started from anywhere.
- **`src/functions/handleCommands.js` / `handleEvents.js`** – same pattern; static, explicit module loading. The `handleCommands` registration also now logs how many slash commands were registered.
- **`src/commands/slash/ban.js`** – reassignment to a `const` (guaranteed `TypeError` at runtime when a guild member resolved from cache). Removed the dead branch.
- **`src/commands/slash/globalban.js`** – ban record was inserted with `staffMember` and `dateIssued` swapped.
- **`src/commands/slash/syncban.js`** and `globalban.js` / `unglobalban.js` / `index.js` – two incompatible tables (`global_bans` vs `globalbans`) were used interchangeably. Everything now uses **`globalbans`**.
- **`src/commands/slash/rolestrip.js` / `unrolestrip.js`** – SQL built with template strings; now parameterized.
- **`src/commands/slash/syncban.js`** – now reads from `globalbans`.
- **`install.sql`** – was missing **8 tables the code requires** (`botsettings`, `logchannels`, `rolestrips`, `personaloffices`, `fgtags`, `whitelisted_webhooks`, `dontrolestrip`, `globalbans`). It now creates everything and seeds the two singleton settings rows the bot reads on boot.

## ⚠️ Before anything else: the secrets in this repo are blown

`config.js` contains a **live Discord bot token** and the **MySQL password** for a real server, committed to git history. Treat both as compromised:

1. Reset the bot token in the [Discord Developer Portal](https://discord.com/developers/applications) → your application → Bot → *Reset Token*.
2. Change the MySQL password (the bot's local `kitty` user, and any old remote passwords still in git history).
3. Never reuse the old values; update `config.js` with the new ones.

Also note: any `.exe` built from this repo **has `config.js` embedded in it**. Anyone who has the exe can extract the token and DB password. Never share the exe.

## Prerequisites

- [Node.js](https://nodejs.org/) **22 LTS** (works: 20+)
- A MySQL/MariaDB server you control
- A Discord application + bot created in the Developer Portal

### Discord Developer Portal setup

1. Create an application → **Bot** → create bot, copy the **token** and the **application (client) ID** into `config.js`.
2. Under Bot → **Privileged Gateway Intents**, enable **Server Members Intent** and **Message Content Intent**. The bot will not work without these.
3. Invite the bot with this URL (replace `CLIENT_ID`):
   `https://discord.com/api/oauth2/authorize?client_id=CLIENT_ID&permissions=8&scope=bot%20applications.commands`
   (Administrator permission is what the bot was written for.)

### Database

```bash
mysql -u root -p -e "CREATE DATABASE kitty CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p -e "CREATE USER 'kitty'@'localhost' IDENTIFIED BY 'kitty'; GRANT ALL PRIVILEGES ON kitty.* TO 'kitty'@'localhost'; FLUSH PRIVILEGES;"
mysql -u kitty -pkitty kitty < install.sql
```

(Change the `kitty` password once things work — the config points at localhost with this basic setup.)

Then fill in the seeded rows with **your** channel/category/role IDs (see below). The `permissions` table also needs at least one row granting your staff role owner permission, e.g.:

```sql
INSERT INTO permissions (guild_id, role_id, owner_permissions) VALUES ('YOUR_GUILD_ID', 'YOUR_ROLE_ID', TRUE);
```

### `config.js` – what to set

| Key | Meaning |
|---|---|
| `TOKEN` | Bot token from the Developer Portal |
| `clientID` | Application (client) ID |
| `domain` / `connectLink` / `serverName` / `BotName` / `footer` | Branding and links shown in embeds |
| `authorizedUserIds` / `owners` | Discord user IDs that may use owner-only commands |
| `allowedGuilds` | Guild IDs the bot serves |
| `blacklistLoggingChannelId` / `gBanLoggingChannelId` | Log channels |
| `bypassRoleId` / `approveAndRevokeRoleIds` | Role IDs for the ban-review flow |
| `whitelistedChannels` | Channels allowed to post webhooks |
| `sql.host` / `sql.user` / `sql.password` / `sql.database` | MySQL connection |
| `PORT` | Port for the express HTTP endpoints (ban logs etc.) |

All the old-server channel/role/guild IDs have been replaced with Miami Roleplay's (see the table above), including the in-game ban log channel, Staff Coordinator role, and invite/member log channel.

## Running

```bash
npm install
npm start
```

Slash commands are registered **globally** on startup and can take up to an hour to appear in Discord.

The bot will not run correctly until: MySQL is reachable, `install.sql` has been imported, `botsettings` / `logchannels` seed rows are filled in, and the privileged intents are enabled.

## Building a Windows .exe

The build must happen on a **Windows machine with Node.js 22 installed** (the tool copies your local Node runtime into the exe):

1. Copy this folder to your Windows PC.
2. Double-click **`Make-Windows-Exe.bat`**.
3. When it finishes, **`Watcher.exe`** appears in the same folder. Double-click it to run.

The exe is fully standalone (no Node install needed to *run* it) but the bot still needs: the MySQL database reachable from wherever it runs, valid `config.js` values (they are embedded at build time), and the Discord intents enabled.

> The sandbox this repo was prepared in runs Linux, so a ready-to-run `Watcher.exe` could not be produced there. What was produced here and verified: the full bundle (`esbuild`), the SEA blob, and a working **Linux single-file binary** at `dist/Watcher` (run `./build-linux.sh` to recreate it). The Windows steps above mirror that exact process on Windows.

> **Honesty note:** the packed bundle was syntax-checked and injected, but the bot was never started here — starting it would log into the live Discord bot and connect to the production database, which is not something to do blindly. Your first real run happens on your machine.

## What is already wired for Miami Roleplay

| Setting | Value |
|---|---|
| Bot token / client ID | set in `config.js` (the token you gave me — **rotate it, it is committed to git**) |
| Branding | Miami Roleplay (`footer`, `serverName`, status embed, presence, restart embed, footers) |
| Staff roles (only roles allowed to use privileged commands, incl. anti-nuke bypass) | `1576065927709991038`, `1576065927709991037`, `1576065927676428373`, `1576065927676428372` |
| `/rolestrip` staff-role check | same 4 roles (plus Discord Administrator) |
| censor_role (anti-nuke punishment role "censored") | `1576065927613645009` |
| "Never strip" protected role | `1576065927709991038` |
| Ban bypass (cooldown bypass for `/blacklist` & `/globalban`) | `1576065927709991038` |
| Ban review approve/revoke role(s) | `1576065927613645008` (Staff Coordinator) |
| Staff Coordinator (alt alerts, ban review buttons, in-game ban escalation) | `1576065927613645008` |
| Channel: blacklist logs | `1576065933481345073` |
| Channel: global ban logs | `1576065933305315449` |
| Channel: in-game ban logs (`/sasrp/banlog`) | `1576065933305315450` |
| Channel: ban review / escalation log | `1576065933305315451` |
| Channel: alt account logs + member/invite log | `1576065933481345065` (alt logs), `1576065933481345066` (member log) |
| Channel: blacklist logs (anti-nuke censored users) | logs go via `logchannels` table — still NULL, see below |
| Channel: role strip logs | `1576065933481345072` |
| Channel: office logs | `1576065933305315454` |
| Permissions table | template INSERT for the 4 staff roles is **commented out in install.sql** — needs your guild ID |
| Server invite link (used as `domain`) | `https://discord.gg/J5uUUEpAU7` |
| Guild ID | `1576065927412318268` (allowedGuilds, targetGuildId, botsettings.guildID, permissions seed) |
| CFX servers | `lemrey5` (main), `j3rook`, `8eev3bb` — `cfxServerCode` + `extraServers` |
| Permissions table | `install.sql` now grants full permissions to the 4 staff roles (re-runnable) |

## Still needs YOU (placeholders in config.js / install.sql)

1. ~~Your guild (server) ID~~ — done: `1576065927412318268` (allowedGuilds, targetGuildId, botsettings.guildID, permissions seed).
2. ~~`cfxServerCode`~~ — done: `lemrey5` + `j3rook` and `8eev3bb` in `extraServers` (status embed shows all three).
3. **Status embed channel (`statusChannelId`)** and **restart announcement channel (`restartChannelId`)** — currently `null` = those features are **disabled** (no error spam). Set them to enable.
4. **Owner user IDs** (`owners` / `authorizedUserIds`) — empty for now; the 4 staff roles + Administrator + guild owner still authorize everything.
5. **EasyAdmin** — deliberately disabled (`easyAdminEnabled: false`, URL is a placeholder); you said you'll set it up yourself. Set `easyAdminUnbanUrl` + flip to `true` when ready, and **rotate `banlogSecret`** (used for both `/sasrp/banlog` and EasyAdmin).
6. **`errChannel` in `logchannels`** — bot internal errors currently log only to the console.
7. **FiveM connect link** in `connectLink` — placeholder `YOURCODE` until you send it.
8. Rotate **both** the old and new Discord token and the MySQL password — all of them are in this repo's git history.

## How the permission model works now

Privileged commands authorize in two layers:

1. **The 4 staff roles from `config.staffRoleIds`** (plus Discord Administrator and the guild owner) — anti-nuke exemptions, `/unrolestrip`, prefix commands.
2. **The `permissions` table** — role → `*_permissions` columns, checked by `/ban`, `/blacklist`, etc. Run the commented INSERT in `install.sql` with your guild ID to grant the 4 staff roles full permissions.
