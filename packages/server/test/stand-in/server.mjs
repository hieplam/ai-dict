/* global process, console, setInterval */
// A stand-in for the lookup server. It records that it started, and logs the line that the real server logs.
import { appendFileSync } from 'node:fs';

appendFileSync(
  process.env.STAND_IN_RECORD,
  JSON.stringify({
    who: 'server',
    tunnelToken: process.env.TUNNEL_TOKEN ?? null,
    cloudflareTunnelToken: process.env.CLOUDFLARE_TUNNEL_TOKEN ?? null,
  }) + '\n',
);
if (process.env.STAND_IN_SERVER_EXIT === '1') process.exit(4);
console.log('{"event":"server.listening","port":8787}');
setInterval(() => {}, 1000);
