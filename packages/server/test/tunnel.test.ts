import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resolveBaseUrl } from '../scripts/base-url.ts';
import { runTunnel } from '../scripts/tunnel-lib.ts';

const TOKEN = 'tunnel-token-for-the-test-0123456789';
const ACCESS = 'access-token-for-the-test-0123456789ab';
const standIn = (name: string): string => join(import.meta.dirname, 'stand-in', name);

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

interface Record {
  who: string;
  argv?: string[];
  tunnelToken: string | null;
  cloudflareTunnelToken: string | null;
  accessToken?: string | null;
}

function setup(extra: Readonly<{ [name: string]: string }> = {}, withToken = true) {
  const dir = mkdtempSync(join(tmpdir(), 'ai-dict-tunnel-test-'));
  dirs.push(dir);
  const recordFile = join(dir, 'record.jsonl');
  const lines: string[] = [];
  const stop = new AbortController();
  const deps = {
    env: {
      PATH: process.env['PATH'],
      SystemRoot: process.env['SystemRoot'],
      STAND_IN_RECORD: recordFile,
      LOOKUP_ACCESS_TOKEN: ACCESS,
      ...(withToken ? { CLOUDFLARE_TUNNEL_TOKEN: TOKEN } : {}),
      ...extra,
    },
    server: { bin: process.execPath, args: [standIn('server.mjs')] },
    cloudflared: { bin: process.execPath, args: [standIn('cloudflared.mjs')] },
    print: (line: string) => {
      lines.push(line);
      if (line === 'TUNNEL UP') setTimeout(() => stop.abort(), 50);
    },
    stop: stop.signal,
    upTimeoutMs: 5000,
  };
  const records = (): Record[] =>
    readFileSync(recordFile, 'utf8')
      .split('\n')
      .filter((l) => l !== '')
      .map((l) => JSON.parse(l) as Record);
  return { deps, lines, records, stop };
}

describe('runTunnel', () => {
  it('starts the server and cloudflared, keeps the token out of the arguments, prints TUNNEL UP, then stops', async () => {
    const { deps, lines, records } = setup();
    const code = await runTunnel(deps);
    expect(lines).toEqual(['TUNNEL UP', 'TUNNEL DOWN']);
    expect(code).toBe(0);
    const all = records();
    const tunnel = all.find((r) => r.who === 'cloudflared');
    const server = all.find((r) => r.who === 'server');
    expect(server).toBeDefined();
    expect(tunnel?.argv).toEqual(['tunnel', '--no-autoupdate', 'run']);
    expect(tunnel?.argv?.join(' ')).not.toContain(TOKEN);
    expect(tunnel?.tunnelToken).toBe(TOKEN);
    expect(tunnel?.accessToken).toBeNull();
    expect(tunnel?.cloudflareTunnelToken).toBeNull();
    expect(server?.tunnelToken).toBeNull();
    expect(server?.cloudflareTunnelToken).toBeNull();
    for (const line of lines) expect(line).not.toContain(TOKEN);
  });

  it('prints TUNNEL FAIL give CLOUDFLARE_TUNNEL_TOKEN, exits 1 and starts nothing without the token', async () => {
    const { deps, lines } = setup({}, false);
    expect(await runTunnel(deps)).toBe(1);
    expect(lines).toEqual(['TUNNEL FAIL give CLOUDFLARE_TUNNEL_TOKEN']);
    expect(() => readFileSync(deps.env.STAND_IN_RECORD, 'utf8')).toThrow();
  });

  it('prints TUNNEL FAIL and stops the server when cloudflared exits at start', async () => {
    const { deps, lines } = setup({ STAND_IN_EXIT_AT_START: '1' });
    expect(await runTunnel(deps)).toBe(1);
    expect(lines).toEqual(['TUNNEL FAIL cloudflared exited']);
  });

  it('prints TUNNEL FAIL and stops cloudflared when the server exits at start', async () => {
    const { deps, lines } = setup({ STAND_IN_SERVER_EXIT: '1' });
    expect(await runTunnel(deps)).toBe(1);
    expect(lines).toEqual(['TUNNEL FAIL server exited']);
  });

  it('prints TUNNEL FAIL when the cloudflared executable does not exist', async () => {
    const { deps, lines } = setup();
    const code = await runTunnel({
      ...deps,
      cloudflared: { bin: join(tmpdir(), 'no-such-cloudflared-binary'), args: [] },
    });
    expect(code).toBe(1);
    expect(lines).toEqual(['TUNNEL FAIL cloudflared did not start']);
  });

  it('prints TUNNEL FAIL when the two processes are not ready in time', async () => {
    const { deps, lines } = setup();
    const code = await runTunnel({
      ...deps,
      cloudflared: { bin: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] },
      upTimeoutMs: 400,
    });
    expect(code).toBe(1);
    expect(lines).toEqual(['TUNNEL FAIL not up in time']);
  });

  it('stops without TUNNEL UP when the stop signal comes first', async () => {
    const { deps, lines, stop } = setup();
    stop.abort();
    expect(await runTunnel(deps)).toBe(0);
    expect(lines).toEqual(['TUNNEL DOWN']);
  });
});

describe('resolveBaseUrl', () => {
  it('reads the variable that --url-from names and strips the trailing slash', () => {
    expect(
      resolveBaseUrl(['--url-from', 'LOOKUP_PUBLIC_URL'], {
        LOOKUP_PUBLIC_URL: 'https://x.invalid/',
      }),
    ).toEqual({ url: 'https://x.invalid' });
  });

  it('fails with the variable name, not a value, when the variable is empty', () => {
    expect(resolveBaseUrl(['--url-from', 'LOOKUP_PUBLIC_URL'], {})).toEqual({
      error: 'LOOKUP_PUBLIC_URL is not set',
    });
  });

  it('keeps --url first, then LOOKUP_SERVER_URL, then the local default', () => {
    expect(
      resolveBaseUrl(['--url', 'http://a.invalid/'], { LOOKUP_SERVER_URL: 'http://b' }),
    ).toEqual({
      url: 'http://a.invalid',
    });
    expect(resolveBaseUrl([], { LOOKUP_SERVER_URL: 'http://b' })).toEqual({ url: 'http://b' });
    expect(resolveBaseUrl([], { PORT: '9000' })).toEqual({ url: 'http://127.0.0.1:9000' });
    expect(resolveBaseUrl([], {})).toEqual({ url: 'http://127.0.0.1:8787' });
  });
});
