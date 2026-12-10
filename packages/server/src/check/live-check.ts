import { DEFAULT_OUTPUT_FORMAT } from '@ai-dict/app/domain/default-template';
import type { LookupPayload } from '../core/ports.ts';

export interface LiveCheckDeps {
  readonly baseUrl: string;
  readonly accessToken: string;
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  readonly print: (line: string) => void;
}

const CHECK_REQUEST: LookupPayload = {
  word: 'serendipity',
  context: 'Finding the old map in a market stall was pure serendipity.',
  url: 'https://example.com/',
  title: 'Check',
  target: 'en',
  outputFormat: DEFAULT_OUTPUT_FORMAT,
  promptEnvelope: '',
};

interface ParsedEvent {
  readonly event: string;
  readonly data: unknown;
}

function parseSse(text: string): ParsedEvent[] {
  const events: ParsedEvent[] = [];
  for (const block of text.split('\n\n')) {
    const name = /^event: (.+)$/m.exec(block)?.[1];
    const data = /^data: (.+)$/m.exec(block)?.[1];
    if (name === undefined || data === undefined) continue;
    try {
      events.push({ event: name, data: JSON.parse(data) as unknown });
    } catch {
      // A block with broken JSON is not an event.
    }
  }
  return events;
}

const textOf = (data: unknown): string =>
  typeof data === 'object' && data !== null && typeof (data as { text?: unknown }).text === 'string'
    ? (data as { text: string }).text
    : '';

const fieldOf = (data: unknown, key: string): string =>
  typeof data === 'object' &&
  data !== null &&
  typeof (data as Record<string, unknown>)[key] === 'string'
    ? (data as Record<string, string>)[key]!
    : '';

/**
 * The live check (spec 6): it asserts structure only, never the wording. A line never holds the URL or a token,
 * and a failure reason is a fixed text, because the message of a network error can hold the URL.
 * Returns true when every fact passes.
 */
export async function runLiveCheck(deps: LiveCheckDeps): Promise<boolean> {
  const fail = (fact: string, reason: string): false => {
    deps.print(`LOOKUP FAIL ${fact}: ${reason}`);
    return false;
  };

  let health: Response;
  try {
    health = await deps.fetch(`${deps.baseUrl}/healthz`);
  } catch {
    return fail('healthz', 'unreachable');
  }
  if (health.status !== 200) return fail('healthz', `status ${health.status}`);
  deps.print('LOOKUP PASS healthz');

  let denied: Response;
  try {
    denied = await deps.fetch(`${deps.baseUrl}/lookup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(CHECK_REQUEST),
    });
  } catch {
    return fail('unauthorized', 'unreachable');
  }
  if (denied.status !== 401) return fail('unauthorized', `status ${denied.status}`);
  deps.print('LOOKUP PASS unauthorized 401');

  let res: Response;
  try {
    res = await deps.fetch(`${deps.baseUrl}/lookup`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${deps.accessToken}`,
      },
      body: JSON.stringify(CHECK_REQUEST),
    });
  } catch {
    return fail('stream', 'unreachable');
  }
  if (res.status !== 200) return fail('stream', `status ${res.status}`);

  const events = parseSse(await res.text());
  const errorEvent = events.find((e) => e.event === 'error');
  if (errorEvent !== undefined) return fail('stream', `error ${fieldOf(errorEvent.data, 'code')}`);
  const deltas = events.filter((e) => e.event === 'delta');
  const chars = deltas.reduce((sum, e) => sum + textOf(e.data).length, 0);
  if (deltas.length < 2) return fail('stream', `${deltas.length} deltas`);
  if (chars === 0) return fail('stream', 'empty text');
  deps.print(`LOOKUP PASS stream deltas=${deltas.length} chars=${chars}`);

  const done = events.find((e) => e.event === 'done');
  const model = done === undefined ? '' : fieldOf(done.data, 'model');
  if (model === '') return fail('done', 'missing');
  deps.print(`LOOKUP PASS done model=${model}`);
  return true;
}
