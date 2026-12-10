import { describe, expect, it } from 'vitest';
import { LookupError } from '../src/core/ports.ts';
import type { LookupEvent, LookupStream } from '../src/core/ports.ts';
import { ACCESS_TOKEN, VALID_BODY, fakeLookup, makeApp, parseEvents, post } from './helpers.ts';

const answer: LookupEvent[] = [
  { type: 'delta', text: 'Hel' },
  { type: 'delta', text: 'lo ' },
  { type: 'delta', text: 'world' },
  { type: 'done', model: 'claude-sonnet-test', costUsd: 0.01 },
];

describe('GET /healthz and unknown paths', () => {
  it('answers 200 {"status":"ok"} with no access token and no lookup call', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const { app } = makeApp(lookup);
    const res = await app.request('/healthz');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(calls).toHaveLength(0);
  });

  it.each([
    ['GET', '/nothing'],
    ['GET', '/lookup'],
    ['POST', '/healthz'],
  ])('answers 404 for %s %s', async (method, path) => {
    const { app } = makeApp(fakeLookup(answer).lookup);
    const res = await app.request(path, { method });
    expect(res.status).toBe(404);
  });
});

describe('POST /lookup request checks', () => {
  it('answers 400 for a body that is not JSON', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup).app.request('/lookup', post('not json'));
    expect(res.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it.each([
    ['a missing word', { ...VALID_BODY, word: undefined }],
    ['an empty word', { ...VALID_BODY, word: '' }],
    ['an extra key (provider)', { ...VALID_BODY, provider: 'gemini' }],
    ['a wrong type', { ...VALID_BODY, forceLiteral: 'yes' }],
    ['a wrong refine value', { ...VALID_BODY, refine: 'shorter' }],
  ])('answers 400 for %s', async (_name, body) => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(body)));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: 'Bad Request' });
    expect(calls).toHaveLength(0);
  });

  it('answers 413 when content-length is over the limit, before it reads the body', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup, 100).app.request(
      '/lookup',
      post(JSON.stringify(VALID_BODY), { 'content-length': '101' }),
    );
    expect(res.status).toBe(413);
    expect(calls).toHaveLength(0);
  });

  it('answers 413 when the real body is over the limit and no content-length is declared', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup, 100).app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    expect(res.status).toBe(413);
    expect(calls).toHaveLength(0);
  });
});

describe('POST /lookup event stream', () => {
  it('streams the deltas in order, then one done event, and passes the request to the lookup', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(parseEvents(await res.text())).toEqual([
      { event: 'delta', data: { text: 'Hel' } },
      { event: 'delta', data: { text: 'lo ' } },
      { event: 'delta', data: { text: 'world' } },
      { event: 'done', data: { model: 'claude-sonnet-test' } },
    ]);
    expect(calls).toEqual([VALID_BODY]);
  });

  it('accepts the optional fields', async () => {
    const { lookup, calls } = fakeLookup(answer);
    const body = { ...VALID_BODY, forceLiteral: true, sourceLang: 'fr', refine: 'simpler' };
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(body)));
    await res.text();
    expect(calls[0]).toMatchObject({ forceLiteral: true, sourceLang: 'fr', refine: 'simpler' });
  });

  it('sends one error event with the fixed code when the stream throws after a delta', async () => {
    const lookup: LookupStream = async function* () {
      yield { type: 'delta', text: 'Hel' };
      throw new LookupError('TIMEOUT');
    };
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    expect(parseEvents(await res.text())).toEqual([
      { event: 'delta', data: { text: 'Hel' } },
      { event: 'error', data: { code: 'TIMEOUT' } },
    ]);
  });

  it('maps an unknown error to UPSTREAM and never sends its text', async () => {
    const lookup: LookupStream = async function* () {
      yield* [] as LookupEvent[];
      throw new Error('sdk text with the word zyzzyva-secret-word');
    };
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    const text = await res.text();
    expect(parseEvents(text)).toEqual([{ event: 'error', data: { code: 'UPSTREAM' } }]);
    expect(text).not.toContain('sdk text');
  });

  it('sends an UPSTREAM error event when the stream ends without a done event', async () => {
    const { lookup } = fakeLookup([{ type: 'delta', text: 'x' }]);
    const res = await makeApp(lookup).app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    expect(parseEvents(await res.text()).at(-1)).toEqual({
      event: 'error',
      data: { code: 'UPSTREAM' },
    });
  });

  it('aborts the lookup signal when the client closes the stream, and logs outcome aborted', async () => {
    let seen: AbortSignal | undefined;
    const lookup: LookupStream = async function* (_request, signal) {
      seen = signal;
      yield { type: 'delta', text: 'first' };
      await new Promise<void>((resolve) =>
        signal.addEventListener('abort', () => resolve(), { once: true }),
      );
    };
    const { app, lines } = makeApp(lookup);
    const res = await app.request('/lookup', post(JSON.stringify(VALID_BODY)));
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();
    expect(seen?.aborted).toBe(true);
    expect(lines.map((l) => JSON.parse(l) as { outcome?: string }).at(-1)?.outcome).toBe('aborted');
  });
});

describe('log rule (spec 3.5)', () => {
  const secrets = [
    VALID_BODY.word,
    VALID_BODY.context,
    VALID_BODY.url,
    VALID_BODY.title,
    'Hello answer text',
    'sdk error text',
    ACCESS_TOKEN,
  ];

  it('writes lookup.done with counts only, and no word, sentence, URL, answer or token', async () => {
    const { lookup } = fakeLookup([
      { type: 'delta', text: 'Hello answer text' },
      { type: 'done', model: 'claude-sonnet-test', costUsd: 0.5 },
    ]);
    const { app, lines } = makeApp(lookup);
    await (await app.request('/lookup', post(JSON.stringify(VALID_BODY)))).text();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({
      level: 'info',
      event: 'lookup.done',
      outcome: 'success',
      model: 'claude-sonnet-test',
      deltas: 1,
      chars: 17,
      costUsd: 0.5,
    });
    for (const secret of secrets) expect(lines.join('\n')).not.toContain(secret);
  });

  it('keeps the same rule when the lookup fails with an error text', async () => {
    const lookup: LookupStream = async function* () {
      yield { type: 'delta', text: 'Hello answer text' };
      throw new Error(`sdk error text ${VALID_BODY.word} ${VALID_BODY.context}`);
    };
    const { app, lines } = makeApp(lookup);
    await (await app.request('/lookup', post(JSON.stringify(VALID_BODY)))).text();
    expect(JSON.parse(lines[0]!)).toMatchObject({ outcome: 'UPSTREAM', deltas: 1 });
    for (const secret of secrets) expect(lines.join('\n')).not.toContain(secret);
  });
});
