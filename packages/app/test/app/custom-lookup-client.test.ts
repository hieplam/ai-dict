import { describe, it, expect, vi } from 'vitest';
import { CustomLookupClient } from '../../src/app/custom-lookup-client';
import { isLookupError, type LookupRequest } from '../../src';

const req: LookupRequest = {
  word: 'bank',
  context: 'river bank',
  url: 'https://x',
  title: 'T',
  target: 'vi',
  outputFormat: 'Define {word}',
  promptEnvelope: '',
  provider: 'custom',
  sourceLangOverride: true,
  forceLiteral: true,
};

function streamOf(pieces: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  let i = 0;
  return new ReadableStream({
    pull(controller) {
      if (i >= pieces.length) {
        controller.close();
        return;
      }
      controller.enqueue(enc.encode(pieces[i]));
      i++;
    },
  });
}

const delta = (text: string): string => `event: delta\ndata: ${JSON.stringify({ text })}\n\n`;
const done = (model: string): string => `event: done\ndata: ${JSON.stringify({ model })}\n\n`;
const errEvt = (code: string): string => `event: error\ndata: ${JSON.stringify({ code })}\n\n`;

function okFetch(pieces: string[]) {
  return vi.fn((url: string, init: unknown) => {
    void url;
    void init;
    return Promise.resolve({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: () => Promise.reject(new Error('not used')),
      body: streamOf(pieces),
    });
  });
}
function statusFetch(status: number, retryAfter?: string) {
  return vi.fn((url: string, init: unknown) => {
    void url;
    void init;
    return Promise.resolve({
      ok: false,
      status,
      headers: {
        get: (n: string) => (n.toLowerCase() === 'retry-after' ? (retryAfter ?? null) : null),
      },
      json: () => Promise.resolve({ message: 'x' }),
      body: null,
    });
  });
}

function make(
  fetchImpl: ReturnType<typeof okFetch>,
  url = 'https://dict.example.com',
  token = 'tok-123',
) {
  return new CustomLookupClient({
    fetch: fetchImpl,
    getServerUrl: () => url,
    getToken: () => token,
  });
}

async function failureOf(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error('expected a rejection');
}

describe('CustomLookupClient', () => {
  it('posts to <server URL>/lookup with the bearer header and a body without provider', async () => {
    const f = okFetch([delta('hi'), done('sonnet')]);
    await make(f, 'https://dict.example.com/').lookup(req);
    const [url, init] = f.mock.calls[0] as [
      string,
      { method: string; headers: Record<string, string>; body: string },
    ];
    expect(url).toBe('https://dict.example.com/lookup');
    expect(init.method).toBe('POST');
    expect(init.headers['Authorization']).toBe('Bearer tok-123');
    expect(init.headers['Content-Type']).toBe('application/json');
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(body).toEqual({
      word: 'bank',
      context: 'river bank',
      url: 'https://x',
      title: 'T',
      target: 'vi',
      outputFormat: 'Define {word}',
      promptEnvelope: '',
      forceLiteral: true,
    });
    expect('provider' in body).toBe(false);
  });

  it('calls onChunk with growing text and returns provider custom with the model of done', async () => {
    const f = okFetch([
      delta('DEFINED_AS: "bank" | literal\nTRANSLATION: "bờ"\n\n'),
      delta('A river '),
      delta('side.'),
      done('claude-sonnet-x'),
    ]);
    const onChunk = vi.fn();
    const result = await make(f).lookup(req, { onChunk });
    const texts = onChunk.mock.calls.map((c) => c[0] as string);
    expect(texts.length).toBeGreaterThanOrEqual(2);
    expect(texts[texts.length - 1]).toBe('A river side.');
    expect(texts[0]!.length).toBeLessThan(texts[texts.length - 1]!.length);
    expect(result.provider).toBe('custom');
    expect(result.model).toBe('claude-sonnet-x');
    expect(result.markdown).toBe('A river side.');
    expect(result.translation).toBe('bờ');
    expect(result.fromCache).toBe(false);
  });

  it('reads frames that use CRLF line ends and frames split across reads', async () => {
    const f = okFetch([
      'event: delta\r\ndata: {"text":"ab',
      'c"}\r\n\r\n',
      done('m').replace(/\n/g, '\r\n'),
    ]);
    const result = await make(f).lookup(req);
    expect(result.markdown).toBe('abc');
  });

  it('maps 401 to INVALID_KEY and 429 to RATE_LIMIT', async () => {
    const e401 = await failureOf(make(statusFetch(401) as never).lookup(req));
    expect(isLookupError(e401) && e401.code).toBe('INVALID_KEY');
    const e429 = await failureOf(make(statusFetch(429, '5') as never).lookup(req));
    expect(isLookupError(e429) && e429.code).toBe('RATE_LIMIT');
    expect(isLookupError(e429) && e429.retryAfterSec).toBe(5);
  });

  it('maps an error event to a mapped error', async () => {
    const e = await failureOf(make(okFetch([delta('part'), errEvt('UPSTREAM')])).lookup(req));
    expect(isLookupError(e)).toBe(true);
    expect(isLookupError(e) && e.code).toBe('NETWORK');
    const t = await failureOf(make(okFetch([errEvt('TIMEOUT')])).lookup(req));
    expect(isLookupError(t) && t.code).toBe('NETWORK');
  });

  it('maps a stream that ends without done to PARSE', async () => {
    const e = await failureOf(make(okFetch([delta('part')])).lookup(req));
    expect(isLookupError(e) && e.code).toBe('PARSE');
  });

  it('returns NO_KEY with no fetch call when the URL or the token is missing', async () => {
    const f1 = okFetch([done('m')]);
    const e1 = await failureOf(make(f1, '', 'tok').lookup(req));
    expect(isLookupError(e1) && e1.code).toBe('NO_KEY');
    const f2 = okFetch([done('m')]);
    const e2 = await failureOf(make(f2, 'https://dict.example.com', '').lookup(req));
    expect(isLookupError(e2) && e2.code).toBe('NO_KEY');
    expect(f1).not.toHaveBeenCalled();
    expect(f2).not.toHaveBeenCalled();
  });

  it('refuses a server URL that breaks the URL rule, with no fetch call', async () => {
    const f = okFetch([done('m')]);
    const e = await failureOf(make(f, 'http://dict.example.com').lookup(req));
    expect(isLookupError(e) && e.code).toBe('NO_KEY');
    expect(f).not.toHaveBeenCalled();
  });

  it('propagates a caller abort', async () => {
    const f = vi.fn(
      (_u: string, init: { signal: AbortSignal }) =>
        new Promise<never>((_res, rej) => {
          init.signal.addEventListener('abort', () => rej(init.signal.reason as Error), {
            once: true,
          });
        }),
    );
    const ac = new AbortController();
    const p = make(f as never).lookup(req, { signal: ac.signal });
    ac.abort(new DOMException('cancelled', 'AbortError'));
    const e = await failureOf(p);
    expect((e as Error).name).toBe('AbortError');
  });

  it('never puts the token in an error message', async () => {
    const e = await failureOf(
      make(statusFetch(500) as never, 'https://d.example.com', 'SECRET-TOKEN').lookup(req),
    );
    expect(JSON.stringify(e)).not.toContain('SECRET-TOKEN');
    expect((e as Error).message).not.toContain('SECRET-TOKEN');
  });
});

describe('CustomLookupClient edge cases', () => {
  it('skips malformed frames, unknown events and frames with no data', async () => {
    const f = okFetch([
      'event: delta\ndata: {not json\n\n',
      ': a comment line\n\n',
      'event: ping\ndata: {"x":1}\n\n',
      'event: delta\ndata: {"text":42}\n\n',
      'event: delta\ndata: "scalar"\n\n',
      delta('ok'),
      'event: done\ndata: {"model":""}\n\n',
      done('m'),
    ]);
    const result = await make(f).lookup(req);
    expect(result.markdown).toBe('ok');
    expect(result.model).toBe('m');
  });

  it('reads a last frame that has no blank line after it', async () => {
    const f = okFetch([delta('tail'), 'event: done\ndata: {"model":"m"}']);
    const result = await make(f).lookup(req);
    expect(result.markdown).toBe('tail');
  });

  it('streams the first chunk after 400 characters when the signal lines never come', async () => {
    const f = okFetch([delta('x'.repeat(450)), done('m')]);
    const onChunk = vi.fn();
    await make(f).lookup(req, { onChunk });
    expect(onChunk).toHaveBeenCalledTimes(1);
    expect((onChunk.mock.calls[0]![0] as string).length).toBe(450);
  });

  it('maps a response with no body to PARSE', async () => {
    const f = vi.fn((url: string, init: unknown) => {
      void url;
      void init;
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: () => Promise.resolve({}),
        body: null,
      });
    });
    const e = await failureOf(make(f as never).lookup(req));
    expect(isLookupError(e) && e.code).toBe('PARSE');
  });

  it('maps a fetch that throws to NETWORK', async () => {
    const f = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const e = await failureOf(make(f).lookup(req));
    expect(isLookupError(e) && e.code).toBe('NETWORK');
    // A non-Error rejection is the case under test.
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    const nonError = vi.fn(() => Promise.reject('boom'));
    const e2 = await failureOf(make(nonError).lookup(req));
    expect(isLookupError(e2) && e2.code).toBe('NETWORK');
  });

  it('maps a timeout to NETWORK', async () => {
    const f = vi.fn((url: string, init: { signal: AbortSignal }) => {
      void url;
      return new Promise<never>((_res, rej) => {
        init.signal.addEventListener('abort', () => rej(init.signal.reason as Error), {
          once: true,
        });
      });
    });
    const client = new CustomLookupClient({
      fetch: f,
      getServerUrl: () => 'https://dict.example.com',
      getToken: () => 't',
      timeoutMs: 5,
    });
    const e = await failureOf(client.lookup(req));
    expect(isLookupError(e) && e.code).toBe('NETWORK');
  });

  it('rejects at once when the caller signal is already aborted', async () => {
    const f = okFetch([done('m')]);
    const ac = new AbortController();
    ac.abort(new DOMException('cancelled', 'AbortError'));
    const e = await failureOf(make(f).lookup(req, { signal: ac.signal }));
    expect((e as Error).name).toBe('AbortError');
  });

  it('sends sourceLang and refine when the request has them', async () => {
    const f = okFetch([delta('a'), done('m')]);
    await make(f).lookup({ ...req, sourceLang: 'fr', refine: 'simpler' });
    const init = f.mock.calls[0]![1] as { body: string };
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(body['sourceLang']).toBe('fr');
    expect(body['refine']).toBe('simpler');
  });

  it('ignores a non-numeric Retry-After header', async () => {
    const e = await failureOf(make(statusFetch(429, 'soon') as never).lookup(req));
    expect(isLookupError(e) && e.retryAfterSec).toBeUndefined();
  });
});
