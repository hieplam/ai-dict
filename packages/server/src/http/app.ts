import { Hono } from 'hono';
import { z } from 'zod';
import type { Logger } from '../core/log.ts';
import { LookupError } from '../core/ports.ts';
import type { LookupPayload, LookupStream } from '../core/ports.ts';
import { isAuthorized } from './auth.ts';
import { SSE_HEADERS, sseStream } from './sse.ts';
import type { SseEvent } from './sse.ts';

export interface AppLimits {
  /** The largest body of POST /lookup, in bytes. */
  readonly maxBodyBytes: number;
  /** The most lookups that run at the same time. A lookup over this number gets 429. */
  readonly maxConcurrent: number;
}

export interface AppDeps {
  readonly lookup: LookupStream;
  /** The access token that POST /lookup needs as a Bearer token. */
  readonly accessToken: string;
  readonly log: Logger;
  readonly limits: AppLimits;
  readonly now?: () => number;
}

/** A strict schema: every key that is not in the lookup request shape is refused (spec 3.2). */
const LookupBodySchema = z.strictObject({
  word: z.string().min(1),
  context: z.string(),
  url: z.string(),
  title: z.string(),
  target: z.string(),
  outputFormat: z.string(),
  promptEnvelope: z.string(),
  forceLiteral: z.boolean().optional(),
  sourceLang: z.string().optional(),
  refine: z.enum(['simpler', 'examples', 'etymology', 'usage', 'related']).optional(),
});

/** Compile-time check: the schema output is the LookupPayload of the core. */
type SchemaMatchesPayload = z.infer<typeof LookupBodySchema> extends LookupPayload ? true : never;
const schemaMatchesPayload: SchemaMatchesPayload = true;
void schemaMatchesPayload;

export function createApp(deps: AppDeps): Hono {
  const now = deps.now ?? Date.now;
  const app = new Hono();
  let active = 0;

  app.get('/healthz', (c) => c.json({ status: 'ok' }));

  app.post('/lookup', async (c) => {
    if (!isAuthorized(c.req.header('authorization'), deps.accessToken)) {
      return c.json({ message: 'Unauthorized' }, 401, { 'www-authenticate': 'Bearer' });
    }
    const declared = Number(c.req.header('content-length'));
    if (Number.isFinite(declared) && declared > deps.limits.maxBodyBytes) {
      return c.json({ message: 'Payload Too Large' }, 413);
    }
    const raw = await c.req.arrayBuffer();
    if (raw.byteLength > deps.limits.maxBodyBytes)
      return c.json({ message: 'Payload Too Large' }, 413);

    let json: unknown;
    try {
      json = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return c.json({ message: 'Bad Request' }, 400);
    }
    const parsed = LookupBodySchema.safeParse(json);
    if (!parsed.success) return c.json({ message: 'Bad Request' }, 400);

    if (active >= deps.limits.maxConcurrent) {
      return c.json({ message: 'Too Many Requests' }, 429, { 'retry-after': '5' });
    }
    active += 1;
    // The slot is released one time: when the stream ends, when it fails, or when the client closes it.
    let released = false;
    const release = (): void => {
      if (released) return;
      released = true;
      active -= 1;
    };

    const abort = new AbortController();
    c.req.raw.signal.addEventListener('abort', () => abort.abort(), { once: true });
    const events = runLookup(deps, parsed.data, abort.signal, now, release);
    return new Response(
      sseStream(events, () => {
        abort.abort();
        release();
      }),
      { headers: SSE_HEADERS },
    );
  });

  app.notFound((c) => c.json({ message: 'Not Found' }, 404));
  return app;
}

/** Runs one lookup, maps its events to SSE events and writes the log line `lookup.done`. */
async function* runLookup(
  deps: AppDeps,
  payload: LookupPayload,
  signal: AbortSignal,
  now: () => number,
  release: () => void,
): AsyncGenerator<SseEvent> {
  const started = now();
  let deltas = 0;
  let chars = 0;
  let model: string | null = null;
  let costUsd: number | null = null;
  let outcome = 'aborted';
  try {
    for await (const event of deps.lookup(payload, signal)) {
      if (event.type === 'delta') {
        deltas += 1;
        chars += event.text.length;
        yield { event: 'delta', data: { text: event.text } };
      } else {
        model = event.model;
        costUsd = event.costUsd ?? null;
        outcome = 'success';
        yield { event: 'done', data: { model: event.model } };
      }
    }
    if (outcome !== 'success' && !signal.aborted) {
      outcome = 'UPSTREAM';
      yield { event: 'error', data: { code: 'UPSTREAM' } };
    }
  } catch (error) {
    // The code is a fixed word. The message of the error is never sent and never logged.
    const code = error instanceof LookupError ? error.code : 'UPSTREAM';
    outcome = code;
    yield { event: 'error', data: { code } };
  } finally {
    release();
    deps.log.info('lookup.done', {
      outcome,
      model,
      durationMs: now() - started,
      deltas,
      chars,
      costUsd,
    });
  }
}
