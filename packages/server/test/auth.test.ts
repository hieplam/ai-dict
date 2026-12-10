import { describe, expect, it } from 'vitest';
import type { LookupEvent, LookupStream } from '../src/core/ports.ts';
import { isAuthorized } from '../src/http/auth.ts';
import { ACCESS_TOKEN, VALID_BODY, fakeLookup, makeApp, post } from './helpers.ts';

const answer: LookupEvent[] = [
  { type: 'delta', text: 'Hi' },
  { type: 'done', model: 'claude-sonnet-test' },
];
const body = JSON.stringify(VALID_BODY);
const withAuth = (value: string | undefined): RequestInit => {
  const init = post(body);
  const headers = { ...(init.headers as Record<string, string>) };
  if (value === undefined) delete headers['authorization'];
  else headers['authorization'] = value;
  return { ...init, headers };
};

describe('access token guard on POST /lookup', () => {
  it.each([
    ['no Authorization header', undefined],
    ['a wrong token', 'Bearer ' + 'b'.repeat(48)],
    ['a token of another length', 'Bearer short'],
    ['the scheme Basic with the right token', 'Basic ' + ACCESS_TOKEN],
    ['the right token with no scheme', ACCESS_TOKEN],
    ['an empty Bearer value', 'Bearer '],
  ])('answers 401 for %s, and the lookup does not run', async (_name, header) => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup).app.request('/lookup', withAuth(header));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'Unauthorized' });
    expect(calls).toHaveLength(0);
  });

  it('answers 401 before it reads the body, also for a body over the limit', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup, 10).app.request('/lookup', withAuth(undefined));
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it('answers 200 and calls the lookup one time for the right token', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup).app.request('/lookup', withAuth('Bearer ' + ACCESS_TOKEN));
    expect(res.status).toBe(200);
    await res.text();
    expect(calls).toHaveLength(1);
  });

  it('accepts the scheme in any letter case', () => {
    expect(isAuthorized('bearer ' + ACCESS_TOKEN, ACCESS_TOKEN)).toBe(true);
    expect(isAuthorized('Bearer ' + ACCESS_TOKEN + 'x', ACCESS_TOKEN)).toBe(false);
  });

  it('does not ask for a token on /healthz', async () => {
    const res = await makeApp(fakeLookup(answer).lookup).app.request('/healthz');
    expect(res.status).toBe(200);
  });
});

/** A lookup that holds its slot until the test calls release(). */
function gatedLookup() {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const lookup: LookupStream = async function* (_request, signal) {
    yield { type: 'delta', text: 'x' };
    await Promise.race([
      gate,
      new Promise<void>((resolve) =>
        signal.addEventListener('abort', () => resolve(), { once: true }),
      ),
    ]);
    yield { type: 'done', model: 'm' };
  };
  return { lookup, releaseAll: open };
}

describe('concurrency limit on POST /lookup', () => {
  it('answers 429 with Retry-After for a third lookup while 2 run, and not an error event', async () => {
    const { lookup, releaseAll } = gatedLookup();
    const { app } = makeApp(lookup);
    const first = await app.request('/lookup', post(body));
    const second = await app.request('/lookup', post(body));
    const reader = first.body!.getReader();
    await reader.read();
    const third = await app.request('/lookup', post(body));
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBe('5');
    releaseAll();
    while (!(await reader.read()).done) {
      // Reads until the stream ends.
    }
    await second.text();
  });

  it('releases the slot when a lookup ends', async () => {
    const { lookup } = fakeLookup(answer);
    const { app } = makeApp(lookup, 16 * 1024, 1);
    for (let i = 0; i < 3; i += 1) {
      const res = await app.request('/lookup', post(body));
      expect(res.status).toBe(200);
      await res.text();
    }
  });

  it('releases the slot when a lookup fails', async () => {
    const failing: LookupStream = async function* () {
      yield* [] as LookupEvent[];
      throw new Error('boom');
    };
    const { app } = makeApp(failing, 16 * 1024, 1);
    for (let i = 0; i < 2; i += 1) {
      const res = await app.request('/lookup', post(body));
      expect(res.status).toBe(200);
      await res.text();
    }
  });

  it('releases the slot when the client closes the stream, also before the first read', async () => {
    const { lookup } = gatedLookup();
    const { app } = makeApp(lookup, 16 * 1024, 1);
    const first = await app.request('/lookup', post(body));
    await first.body!.cancel();
    const second = await app.request('/lookup', post(body));
    expect(second.status).toBe(200);
    await second.body!.cancel();
  });

  it('does not count a request that failed a check before the lookup started', async () => {
    const { lookup } = fakeLookup(answer);
    const { app } = makeApp(lookup, 16 * 1024, 1);
    for (let i = 0; i < 3; i += 1) {
      expect((await app.request('/lookup', post('not json'))).status).toBe(400);
    }
    expect((await app.request('/lookup', post(body))).status).toBe(200);
  });
});
