import {
  mapError,
  type LookupClient,
  type LookupRequest,
  type LookupResult,
  type LookupError,
} from '../index';
import { normalizeCustomServerUrl } from '../domain/custom-server-url';
import { parseDefinedAs } from '../domain/defined-as';
import { parseTranslation } from '../domain/translation-line';
import { parseRelated } from '../domain/related-line';
import type { FetchLike } from './http-lookup-client';
import { SSE_FRAME_DELIMITER, SSE_LINE_TERMINATOR } from './sse-frames';

// The lookup server limits one lookup to 60 s (spec 3.3); the client waits a little longer.
const DEFAULT_TIMEOUT_MS = 70000;
// Same header rule as the Gemini streaming path: withhold the first repaint until the
// DEFINED_AS and TRANSLATION lines resolve, or this many raw characters arrive.
const HEADER_MAX_BUFFER_CHARS = 400;

export interface CustomLookupDeps {
  fetch: FetchLike;
  /** The server URL. Read per lookup so a settings change applies without a restart. */
  getServerUrl: () => string | Promise<string>;
  /** The access token. Read per lookup; it goes only into the Authorization header (S1). */
  getToken: () => string | Promise<string>;
  timeoutMs?: number;
}

function rejectWith(e: LookupError): never {
  throw Object.assign(new Error(e.message), e);
}
function isThrownLookupError(e: unknown): boolean {
  return e instanceof Error && 'code' in e && 'retryable' in e;
}

/** The request body of the lookup server: the LookupRequest without `provider` and the cache flag. */
function requestBody(req: LookupRequest): string {
  return JSON.stringify({
    word: req.word,
    context: req.context,
    url: req.url,
    title: req.title,
    target: req.target,
    outputFormat: req.outputFormat,
    promptEnvelope: req.promptEnvelope,
    ...(req.forceLiteral !== undefined ? { forceLiteral: req.forceLiteral } : {}),
    ...(req.sourceLang !== undefined ? { sourceLang: req.sourceLang } : {}),
    ...(req.refine !== undefined ? { refine: req.refine } : {}),
  });
}

interface SseEvent {
  event: string;
  data: string;
}
function parseFrame(frame: string): SseEvent | undefined {
  let event = 'message';
  const data: string[] = [];
  for (const line of frame.split(SSE_LINE_TERMINATOR)) {
    if (line.startsWith('event:')) event = line.slice('event:'.length).trim();
    else if (line.startsWith('data:')) data.push(line.slice('data:'.length).replace(/^ /, ''));
  }
  return data.length === 0 ? undefined : { event, data: data.join('\n') };
}

/**
 * The custom provider: posts the lookup request to the owner's lookup server and reads the
 * Server-Sent Events stream (`delta` events, then one `done` event, or one `error` event).
 * Always streams; `onChunk` is optional.
 */
export class CustomLookupClient implements LookupClient {
  constructor(private readonly deps: CustomLookupDeps) {}

  async lookup(
    req: LookupRequest,
    opts?: {
      signal?: AbortSignal;
      onChunk?: (md: string, definedAs?: { term: string; isIdiom: boolean }) => void;
    },
  ): Promise<LookupResult> {
    const [rawUrl, token] = await Promise.all([this.deps.getServerUrl(), this.deps.getToken()]);
    const baseUrl = normalizeCustomServerUrl(rawUrl);
    if (!baseUrl || !token) rejectWith(mapError({ kind: 'no-key', provider: 'custom' }));
    if (navigator.onLine === false) rejectWith(mapError({ kind: 'offline' }));

    const ac = new AbortController();
    const onAbort = (): void => ac.abort(opts?.signal?.reason);
    if (opts?.signal) {
      if (opts.signal.aborted) ac.abort(opts.signal.reason);
      else opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ac.abort(new DOMException('timeout', 'TimeoutError'));
    }, this.deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);

    try {
      const res = await raceAbort(
        this.deps.fetch(`${baseUrl}/lookup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: requestBody(req),
          signal: ac.signal,
        }),
        ac.signal,
      );
      if (!res.ok) {
        const ra = res.headers.get('retry-after');
        const retryAfterSec = ra !== null ? Number(ra) : NaN;
        rejectWith(
          mapError({
            kind: 'http',
            status: res.status,
            provider: 'custom',
            ...(!Number.isNaN(retryAfterSec) ? { retryAfterSec } : {}),
          }),
        );
      }
      const streamBody = (res as unknown as { body: ReadableStream<Uint8Array> | null }).body;
      if (!streamBody) rejectWith(mapError({ kind: 'parse', provider: 'custom' }));

      const reader = streamBody.getReader();
      const decoder = new TextDecoder();
      let raw = '';
      let tail = '';
      let model: string | undefined;
      let headerResolved = false;
      let resolvedDefinedAs: { term: string; isIdiom: boolean } | undefined;

      const handle = (evt: SseEvent): void => {
        let json: unknown;
        try {
          json = JSON.parse(evt.data);
        } catch {
          return; // a malformed frame is skipped, as in the Gemini path
        }
        const obj = (typeof json === 'object' && json !== null ? json : {}) as Record<
          string,
          unknown
        >;
        if (evt.event === 'error') {
          // The server sends a fixed word, never an error text (spec 3.2).
          if (obj['code'] === 'TIMEOUT') rejectWith(mapError({ kind: 'timeout' }));
          rejectWith(mapError({ kind: 'http', status: 502, provider: 'custom' }));
        }
        if (evt.event === 'done') {
          if (typeof obj['model'] === 'string' && obj['model'].length > 0) model = obj['model'];
          return;
        }
        if (evt.event !== 'delta' || typeof obj['text'] !== 'string') return;
        raw += obj['text'];
        if (!opts?.onChunk) return;
        const { definedAs, body: afterDefined } = parseDefinedAs(raw);
        const { translation, body: afterBoth } = parseTranslation(afterDefined);
        if (!headerResolved) {
          const bothResolved = definedAs !== undefined && translation !== undefined;
          if (!bothResolved && raw.length < HEADER_MAX_BUFFER_CHARS) return;
          headerResolved = true;
          resolvedDefinedAs = definedAs;
        }
        opts.onChunk(parseRelated(afterBoth).body, resolvedDefinedAs);
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        tail += decoder.decode(value, { stream: true });
        const frames = tail.split(SSE_FRAME_DELIMITER);
        tail = frames.pop() ?? '';
        for (const frame of frames) {
          const evt = parseFrame(frame);
          if (evt) handle(evt);
        }
      }
      tail += decoder.decode();
      if (tail.trim().length > 0) {
        const evt = parseFrame(tail);
        if (evt) handle(evt);
      }

      // A stream that ends without `done` is broken (spec 4.1), even when text arrived.
      if (model === undefined || raw.length === 0) {
        rejectWith(mapError({ kind: 'parse', provider: 'custom' }));
      }
      const { definedAs, body: afterDefinedAs } = parseDefinedAs(raw);
      const { translation, body: afterTranslation } = parseTranslation(afterDefinedAs);
      const { related, body: parsedBody } = parseRelated(afterTranslation);
      return {
        markdown: parsedBody,
        word: req.word,
        target: req.target,
        model,
        provider: 'custom',
        fromCache: false,
        fetchedAt: Date.now(),
        ...(definedAs !== undefined ? { definedAs } : {}),
        ...(translation !== undefined ? { translation } : {}),
        ...(related !== undefined ? { related } : {}),
      };
    } catch (err) {
      if (opts?.signal?.aborted && !isThrownLookupError(err)) throw err;
      if (timedOut) rejectWith(mapError({ kind: 'timeout' }));
      if (isThrownLookupError(err)) throw err;
      rejectWith(mapError({ kind: 'offline' }));
    } finally {
      clearTimeout(timer);
      if (opts?.signal) opts.signal.removeEventListener('abort', onAbort);
    }
    return rejectWith(mapError({ kind: 'offline' })); // unreachable; mirrors gemini-streaming.ts
  }
}

function raceAbort<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason as Error);
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason as Error);
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}
