/* global process, console, setInterval */
// A stand-in for the cloudflared executable. It records its arguments and its environment, then reports the way cloudflared does.
import { appendFileSync } from 'node:fs';

appendFileSync(
  process.env.STAND_IN_RECORD,
  JSON.stringify({
    who: 'cloudflared',
    argv: process.argv.slice(2),
    tunnelToken: process.env.TUNNEL_TOKEN ?? null,
    cloudflareTunnelToken: process.env.CLOUDFLARE_TUNNEL_TOKEN ?? null,
    accessToken: process.env.LOOKUP_ACCESS_TOKEN ?? null,
  }) + '\n',
);
if (process.env.STAND_IN_EXIT_AT_START === '1') process.exit(3);
console.error('INF Registered tunnel connection connIndex=0');
setInterval(() => {}, 1000);
