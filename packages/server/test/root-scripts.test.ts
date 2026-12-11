import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', '..', '..', 'package.json'), 'utf8'),
) as { scripts: Record<string, string> };

// "bun run --filter" runs a script in a pseudo console on Windows. Ctrl+C then never reaches it (issue #235).
describe('the root scripts that run a long-lived server process', () => {
  it.each(['server:start', 'server:tunnel'])('%s does not use bun run --filter', (name) => {
    const command = root.scripts[name];
    expect(command).toBeDefined();
    expect(command).not.toContain('--filter');
    expect(command).toContain('--cwd packages/server');
  });
});
