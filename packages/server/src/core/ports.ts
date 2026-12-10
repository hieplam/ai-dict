import type { LookupRequest } from '@ai-dict/app/domain/types';

/**
 * The body of POST /lookup: the LookupRequest of the core without the field `provider` and
 * without `sourceLangOverride` (the lookup server has no provider choice and no cache).
 */
export type LookupPayload = Pick<
  LookupRequest,
  | 'word'
  | 'context'
  | 'url'
  | 'title'
  | 'target'
  | 'outputFormat'
  | 'promptEnvelope'
  | 'forceLiteral'
  | 'sourceLang'
  | 'refine'
>;

/** One event of a lookup. `done` is always the last event of a lookup that worked. */
export type LookupEvent =
  | { readonly type: 'delta'; readonly text: string }
  | { readonly type: 'done'; readonly model: string; readonly costUsd?: number | undefined };

/** The fixed words that an `error` event can hold. The stream never holds an error text of the SDK. */
export type LookupErrorCode = 'TIMEOUT' | 'UPSTREAM';

/** A lookup that failed. The message is the fixed code, never a text of the SDK. */
export class LookupError extends Error {
  readonly code: LookupErrorCode;

  constructor(code: LookupErrorCode) {
    super(`The lookup failed: ${code}.`);
    this.name = 'LookupError';
    this.code = code;
  }
}

/**
 * The port of the lookup server: the HTTP app calls it, the Claude adapter implements it.
 * The stream ends after one `done` event, or throws a LookupError. When `signal` aborts, the stream stops.
 */
export type LookupStream = (
  request: LookupPayload,
  signal: AbortSignal,
) => AsyncIterable<LookupEvent>;
