// The composition root: reads the config, builds the Claude adapter and the HTTP app, and listens on 127.0.0.1.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { createClaudeLookup, subprocessEnv } from './claude/claude-lookup.ts';
import { ConfigError, LISTEN_HOST, loadConfig } from './config.ts';
import { createLogger } from './core/log.ts';
import { createApp } from './http/app.ts';

const log = createLogger((line) => console.log(line));

try {
  const config = loadConfig(process.env);
  const lookup = createClaudeLookup({
    model: config.model,
    timeoutMs: config.timeoutMs,
    // A new empty folder for each start: the model has nothing to read in its working folder.
    workspaceDir: mkdtempSync(join(tmpdir(), 'ai-dict-lookup-')),
    env: subprocessEnv(process.env, config.oauthToken),
  });
  const app = createApp({
    lookup,
    accessToken: config.accessToken,
    log,
    limits: { maxBodyBytes: 16 * 1024, maxConcurrent: config.maxConcurrent },
  });
  serve({ fetch: app.fetch, hostname: LISTEN_HOST, port: config.port }, (info) => {
    log.info('server.listening', { port: info.port, model: config.model });
  });
} catch (error) {
  // Only a ConfigError message is safe to print: it names variables, never values.
  console.error(
    error instanceof ConfigError ? error.message : 'The lookup server failed to start.',
  );
  process.exit(1);
}
