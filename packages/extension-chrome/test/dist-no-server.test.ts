import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

// S4 / goal row 5: the extension package holds no server name or address. The test reads the
// built `dist` (when it exists) and the hosts named in `packages/server/.env` (when it exists),
// and prints nothing of either value.
const dist = resolve(__dirname, '../dist');
const envFile = resolve(__dirname, '../../server/.env');

function allFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? allFiles(join(dir, e.name)) : [join(dir, e.name)],
  );
}

function envHosts(): string[] {
  if (!existsSync(envFile)) return [];
  const hosts: string[] = [];
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^[A-Z_]*URL\s*=\s*(\S+)/.exec(line);
    if (!m?.[1]) continue;
    try {
      hosts.push(new URL(m[1].replace(/^["']|["']$/g, '')).hostname);
    } catch {
      // not a URL: skip
    }
  }
  return hosts.filter((h) => h !== '127.0.0.1' && h !== 'localhost');
}

describe.skipIf(!existsSync(dist))('built dist holds no lookup server address (S4)', () => {
  const text = (): string[] =>
    allFiles(dist)
      .filter((f) => /\.(js|json|html|css)$/.test(f))
      .map((f) => readFileSync(f, 'utf8'));

  it('has no local server port literal and no e2e fixture token', () => {
    for (const body of text()) {
      expect(body).not.toMatch(/127\.0\.0\.1:\d+/);
      expect(body).not.toContain('e2e-fixture-access-token');
    }
  });

  it('has no host that packages/server/.env names', () => {
    for (const host of envHosts()) {
      for (const body of text()) expect(body.includes(host)).toBe(false);
    }
  });
});
