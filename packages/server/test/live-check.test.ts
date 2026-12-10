import { describe, expect, it } from 'vitest';
import { runLiveCheck } from '../src/check/live-check.ts';
import type { LookupEvent, LookupStream } from '../src/core/ports.ts';
import { ACCESS_TOKEN, fakeLookup, makeApp } from './helpers.ts';

const BASE = 'http://lookup.invalid';

async function run(
  lookup: LookupStream,
  fetchOverride?: (url: string, init?: RequestInit) => Promise<Response>,
) {
  const { app } = makeApp(lookup);
  const lines: string[] = [];
  const ok = await runLiveCheck({
    baseUrl: BASE,
    accessToken: ACCESS_TOKEN,
    fetch:
      fetchOverride ?? ((url, init) => Promise.resolve(app.request(url.replace(BASE, ''), init))),
    print: (l) => lines.push(l),
  });
  return { ok, lines };
}

const good: LookupEvent[] = [
  { type: 'delta', text: 'Hel' },
  { type: 'delta', text: 'lo' },
  { type: 'done', model: 'claude-sonnet-test' },
];

describe('runLiveCheck', () => {
  it('prints the four PASS lines through the real HTTP app', async () => {
    const { ok, lines } = await run(fakeLookup(good).lookup);
    expect(ok).toBe(true);
    expect(lines).toEqual([
      'LOOKUP PASS healthz',
      'LOOKUP PASS unauthorized 401',
      'LOOKUP PASS stream deltas=2 chars=5',
      'LOOKUP PASS done model=claude-sonnet-test',
    ]);
  });

  it('fails with "0 deltas" for a lookup that yields nothing', async () => {
    const { ok, lines } = await run(fakeLookup([]).lookup);
    expect(ok).toBe(false);
    expect(lines.at(-1)).toBe('LOOKUP FAIL stream: error UPSTREAM');
    const silent = await run(fakeLookup([{ type: 'done', model: 'm' }]).lookup);
    expect(silent.lines.at(-1)).toBe('LOOKUP FAIL stream: 0 deltas');
  });

  it('fails when there is only one delta', async () => {
    const { lines } = await run(
      fakeLookup([
        { type: 'delta', text: 'one' },
        { type: 'done', model: 'm' },
      ]).lookup,
    );
    expect(lines.at(-1)).toBe('LOOKUP FAIL stream: 1 deltas');
  });

  it('fails when the deltas hold no text', async () => {
    const { lines } = await run(
      fakeLookup([
        { type: 'delta', text: '' },
        { type: 'delta', text: '' },
        { type: 'done', model: 'm' },
      ]).lookup,
    );
    expect(lines.at(-1)).toBe('LOOKUP FAIL stream: empty text');
  });

  it('fails when the done event has no model', async () => {
    const { lines } = await run(
      fakeLookup([
        { type: 'delta', text: 'a' },
        { type: 'delta', text: 'b' },
        { type: 'done', model: '' },
      ]).lookup,
    );
    expect(lines.at(-1)).toBe('LOOKUP FAIL done: missing');
  });

  it('fails with a fixed reason when the server is unreachable, without the URL in the line', async () => {
    const { ok, lines } = await run(fakeLookup(good).lookup, () =>
      Promise.reject(new Error(`connect ${BASE}`)),
    );
    expect(ok).toBe(false);
    expect(lines).toEqual(['LOOKUP FAIL healthz: unreachable']);
  });

  it('fails when /healthz does not answer 200', async () => {
    const { lines } = await run(fakeLookup(good).lookup, () =>
      Promise.resolve(new Response('', { status: 503 })),
    );
    expect(lines).toEqual(['LOOKUP FAIL healthz: status 503']);
  });

  it('fails when the lookup request fails or answers a bad status', async () => {
    const health = new Response('{}', { status: 200 });
    let n = 0;
    const down = await run(fakeLookup(good).lookup, () =>
      ++n === 1
        ? Promise.resolve(health)
        : n === 2
          ? Promise.resolve(new Response('', { status: 401 }))
          : Promise.reject(new Error('x')),
    );
    expect(down.lines).toEqual([
      'LOOKUP PASS healthz',
      'LOOKUP PASS unauthorized 401',
      'LOOKUP FAIL stream: unreachable',
    ]);
    n = 0;
    const bad = await run(fakeLookup(good).lookup, () =>
      Promise.resolve(
        ++n === 1
          ? new Response('{}', { status: 200 })
          : n === 2
            ? new Response('', { status: 401 })
            : new Response('', { status: 500 }),
      ),
    );
    expect(bad.lines.at(-1)).toBe('LOOKUP FAIL stream: status 500');
  });

  it('ignores a data block that is not JSON, and never prints the token or the URL', async () => {
    let n = 0;
    const { lines } = await run(fakeLookup(good).lookup, () =>
      Promise.resolve(
        ++n === 1
          ? new Response('{}', { status: 200 })
          : n === 2
            ? new Response('', { status: 401 })
            : new Response(
                'event: delta\ndata: {oops\n\nevent: error\ndata: {"code":"TIMEOUT"}\n\n',
                { status: 200 },
              ),
      ),
    );
    expect(lines.at(-1)).toBe('LOOKUP FAIL stream: error TIMEOUT');
    for (const line of lines) {
      expect(line).not.toContain(ACCESS_TOKEN);
      expect(line).not.toContain(BASE);
    }
  });

  it('fails when the server lets a request with no token pass', async () => {
    let n = 0;
    const { ok, lines } = await run(fakeLookup(good).lookup, () =>
      Promise.resolve(new Response('{}', { status: ++n === 1 ? 200 : 200 })),
    );
    expect(ok).toBe(false);
    expect(lines.at(-1)).toBe('LOOKUP FAIL unauthorized: status 200');
  });

  it('fails with a fixed reason when the request with no token cannot be sent', async () => {
    let n = 0;
    const { lines } = await run(fakeLookup(good).lookup, () =>
      ++n === 1 ? Promise.resolve(new Response('{}')) : Promise.reject(new Error('x')),
    );
    expect(lines.at(-1)).toBe('LOOKUP FAIL unauthorized: unreachable');
  });
});
