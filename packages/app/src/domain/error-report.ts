import { redactPII, scrubSecrets } from './pii';
import type { Provider } from './types';

/** Max errors held locally before consent; oldest dropped beyond this. */
export const ERROR_BUFFER_CAP = 100;
const MESSAGE_MAX = 150;

export type Consent = 'unset' | 'granted' | 'disabled';

export interface ErrorRecord {
  ts: number;
  source: 'lookup' | 'connection.test' | 'thrown';
  code: string;
  provider?: Provider;
  message: string;
  retryable?: boolean;
  retryAfterSec?: number;
  domain?: string;
  extVersion: string;
  browserVersion: string;
  /** Provider failure signature (e.g. 503 / 'UNAVAILABLE' / scrubbed vendor message). */
  httpStatus?: number;
  vendorStatus?: string;
  vendorMessage?: string;
}

export interface CaptureInput {
  source: ErrorRecord['source'];
  error: {
    code: string;
    message: string;
    retryable?: boolean;
    retryAfterSec?: number;
    httpStatus?: number;
    vendorStatus?: string;
    vendorMessage?: string;
  };
  url?: string;
}

export interface CaptureMeta {
  now: number;
  extVersion: string;
  browserVersion: string;
  provider: Provider | undefined;
}

/** Hostname only — never path/query (privacy). undefined on empty/invalid. */
function hostnameOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname || undefined;
  } catch {
    return undefined;
  }
}

/** Mask every web address (a custom server URL can ride inside a network error text) and bearer value. */
function scrubAddresses(text: string): string {
  return text
    .replace(/https?:\/\/[^\s"'<>)]+/gi, '[url]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]');
}

/** Shape a redacted, signature-only record from an error at the message boundary. */
export function toErrorRecord(input: CaptureInput, meta: CaptureMeta): ErrorRecord {
  const message = scrubAddresses(scrubSecrets(redactPII(input.error.message))).slice(
    0,
    MESSAGE_MAX,
  );
  const rec: ErrorRecord = {
    ts: meta.now,
    source: input.source,
    code: input.error.code,
    message,
    extVersion: meta.extVersion,
    browserVersion: meta.browserVersion,
  };
  if (meta.provider) rec.provider = meta.provider;
  if (input.error.retryable !== undefined) rec.retryable = input.error.retryable;
  if (input.error.retryAfterSec !== undefined) rec.retryAfterSec = input.error.retryAfterSec;
  if (input.error.httpStatus !== undefined) rec.httpStatus = input.error.httpStatus;
  if (input.error.vendorStatus) rec.vendorStatus = input.error.vendorStatus.slice(0, MESSAGE_MAX);
  // Re-scrub the vendor message at the record boundary (defence in depth: it was already
  // secret-scrubbed at the mapper; here we also redact PII and re-cap, like `message`).
  if (input.error.vendorMessage)
    rec.vendorMessage = scrubAddresses(scrubSecrets(redactPII(input.error.vendorMessage))).slice(
      0,
      MESSAGE_MAX,
    );
  const domain = hostnameOf(input.url);
  if (domain) rec.domain = domain;
  return rec;
}

/** Append a record, retaining only the most recent ERROR_BUFFER_CAP. */
export function appendCapped(buffer: ErrorRecord[], rec: ErrorRecord): ErrorRecord[] {
  const next = [...buffer, rec];
  return next.length > ERROR_BUFFER_CAP ? next.slice(next.length - ERROR_BUFFER_CAP) : next;
}

/** Fibonacci prompt ladder starting at 3: index 0→3, 1→5, 2→8, 3→13, … */
export function fibThreshold(index: number): number {
  let a = 3;
  let b = 5;
  for (let i = 0; i < index; i++) {
    [a, b] = [b, a + b];
  }
  return a;
}

export type ReportDecision = 'silent' | 'prompt' | 'send';

/** Pure decision: given buffer size + rung + consent, what to do. */
export function decide(state: {
  unsentCount: number;
  thresholdIndex: number;
  consent: Consent;
}): ReportDecision {
  if (state.consent === 'granted') return 'send';
  if (state.consent === 'disabled') return 'silent';
  return state.unsentCount >= fibThreshold(state.thresholdIndex) ? 'prompt' : 'silent';
}
