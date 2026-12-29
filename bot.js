const { Client, GatewayIntentBits, ActivityType, Events } = require('discord.js');

// Hosts that let you set variables in their dashboard don't need this file
try { process.loadEnvFile('settings.env'); } catch {}

const { DISCORD_TOKEN, ROBLOX_GROUP_ID, ROBLOX_PLACE_ID, GAME_NAME } = process.env;

if (!DISCORD_TOKEN || !ROBLOX_GROUP_ID || !ROBLOX_PLACE_ID) {
  console.error('Fill in DISCORD_TOKEN, ROBLOX_GROUP_ID and ROBLOX_PLACE_ID in settings.env');
  process.exit(1);
}

const REFRESH_MS = 30_000; // how often to ask Roblox for new numbers
const SWITCH_MS = 15_000;  // how often the status flips (don't go much lower)

let universeId, members, playing, gameName;

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Error ${res.status} from ${url}`);
  return res.json();
}

async function refresh() {
  try {
    const group = await getJson(`https://groups.roblox.com/v1/groups/${ROBLOX_GROUP_ID}`);
    members = group.memberCount;
  } catch (err) {
    console.warn('Group update failed:', err.message);
  }

  try {
    universeId ??= (await getJson(`https://apis.roblox.com/universes/v1/places/${ROBLOX_PLACE_ID}/universe`)).universeId;
    const game = (await getJson(`https://games.roblox.com/v1/games?universeIds=${universeId}`)).data[0];
    playing = game.playing;
    gameName = GAME_NAME || game.name;
  } catch (err) {
    console.warn('Game update failed:', err.message);
  }
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
let turn = 0;

function showStatus() {
  const lines = [];
  if (members !== undefined) lines.push(`${members.toLocaleString('en-US')} members in the Roblox group`);
  if (playing !== undefined) lines.push(`${playing.toLocaleString('en-US')} playing ${gameName}`);
  if (lines.length === 0) return;

  const text = lines[turn++ % lines.length].slice(0, 128);
  client.user.setPresence({
    status: 'online',
    activities: [{ type: ActivityType.Custom, name: 'stats', state: text }],
  });
}

client.once(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user.tag}`);
  await refresh();
  showStatus();
  setInterval(refresh, REFRESH_MS);
  setInterval(showStatus, SWITCH_MS);
});

client.login(DISCORD_TOKEN);
