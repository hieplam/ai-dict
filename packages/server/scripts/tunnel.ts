// The tunnel: bun run server:tunnel. It starts the lookup server and cloudflared, and prints TUNNEL UP. Spec 3.4.
import { runTunnel } from './tunnel-lib.ts';

const stop = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop.abort());

const code = await runTunnel({
  env: process.env,
  server: { bin: process.execPath, args: ['src/main.ts'] },
  cloudflared: { bin: process.env['CLOUDFLARED_BIN'] || 'cloudflared', args: [] },
  print: (line) => console.log(line),
  stop: stop.signal,
});
process.exit(code);
