import type { LookupError, Provider } from './types';
import { scrubSecrets } from './pii';

export type ErrorInput =
  | { kind: 'no-key'; provider?: Provider }
  | { kind: 'offline' }
  | { kind: 'timeout' }
  | { kind: 'parse'; provider?: Provider }
  | {
      kind: 'http';
      status: number;
      geminiStatus?: string;
      /** Provider-native error type (e.g. Anthropic's 'rate_limit_error'); flows into diag as vendorStatus. */
      vendorStatus?: string;
      retryAfterSec?: number;
      provider?: Provider;
      /** Raw provider error.message; scrubbed + capped here before it can leave the device. */
      vendorMessage?: string;
    }
  | { kind: 'thrown'; error: unknown }
  | { kind: 'cooldown' };

// User-facing vendor wording per provider; absent provider keeps the original
// Gemini wording, so pre-provider call sites and messages are unchanged.
const NAMES: Record<Provider, { product: string; vendor: string }> = {
  gemini: { product: 'Gemini', vendor: 'Google' },
  openai: { product: 'OpenAI', vendor: 'OpenAI' },
  anthropic: { product: 'Claude', vendor: 'Anthropic' },
  custom: { product: 'Custom server', vendor: 'Custom server' },
};

function sanitize(msg: string): string {
  return scrubSecrets(msg).slice(0, 200);
}

export function mapError(input: ErrorInput): LookupError {
  switch (input.kind) {
    case 'no-key': {
      if (input.provider === 'custom') {
        return {
          code: 'NO_KEY',
          message: 'Add your server URL and access token in Settings.',
          retryable: false,
        };
      }
      const { product } = NAMES[input.provider ?? 'gemini'];
      return {
        code: 'NO_KEY',
        message: `Add your ${product} API key in Settings.`,
        retryable: false,
      };
    }
    case 'offline':
    case 'timeout':
      return {
        code: 'NETWORK',
        message: 'Network failed. Check connection and retry.',
        retryable: true,
      };
    case 'parse': {
      const { product } = NAMES[input.provider ?? 'gemini'];
      return { code: 'PARSE', message: `${product} returned unexpected output.`, retryable: false };
    }
    case 'http': {
      const { status, geminiStatus, vendorStatus, retryAfterSec, vendorMessage } = input;
      const { product, vendor } = NAMES[input.provider ?? 'gemini'];
      // The vendor's own failure signature, attached to EVERY http-mapped error for telemetry.
      // httpStatus/vendorStatus are safe provider enums/numbers; vendorMessage is free text so it
      // is secret-scrubbed + capped HERE, before the LookupError can cross the wire (S1).
      // A native vendorStatus (e.g. Anthropic 'rate_limit_error') takes precedence over the
      // Gemini-style geminiStatus so each provider reports its own signature.
      const status_ = vendorStatus ?? geminiStatus;
      const diag: Pick<LookupError, 'httpStatus' | 'vendorStatus' | 'vendorMessage'> = {
        httpStatus: status,
        ...(status_ !== undefined ? { vendorStatus: status_ } : {}),
        ...(vendorMessage ? { vendorMessage: sanitize(vendorMessage) } : {}),
      };
      const base = ((): LookupError => {
        // D1: billing/quota exhaustion, checked FIRST so a dead account is never miscaught
        // by the INVALID_KEY/RATE_LIMIT arms below. Detection is provider-specific:
        if (vendorStatus === 'insufficient_quota') {
          // OpenAI's own error.code is unambiguous on its own — no status check needed.
          return {
            code: 'BILLING',
            message: `${product} account has no credits or billing set up. Add credits with ${vendor}, then try again.`,
            retryable: false,
          };
        }
        if (
          input.provider === 'anthropic' &&
          status === 400 &&
          vendorStatus === 'invalid_request_error' &&
          vendorMessage !== undefined &&
          /credit balance/i.test(vendorMessage)
        ) {
          // Anthropic-only: status + type alone ALSO fire for ordinary malformed requests (from
          // ANY provider), so both the provider AND the message content are load-bearing —
          // anchored to the specific phrase the verified real message actually contains
          // ("credit balance"), not the bare word "billing" which appears in unrelated
          // validation errors too (e.g. a "billing_address" field-validation message).
          return {
            code: 'BILLING',
            message: `${product} account has no credits or billing set up. Add credits with ${vendor}, then try again.`,
            retryable: false,
          };
        }
        if (status === 400 && geminiStatus === 'INVALID_ARGUMENT')
          return {
            code: 'INVALID_KEY',
            message: `${vendor} rejected the API key.`,
            retryable: false,
          };
        if (
          status === 401 ||
          status === 403 ||
          geminiStatus === 'UNAUTHENTICATED' ||
          geminiStatus === 'PERMISSION_DENIED'
        )
          return {
            code: 'INVALID_KEY',
            message:
              input.provider === 'custom'
                ? 'The server rejected the access token.'
                : `${vendor} rejected the API key.`,
            retryable: false,
          };
        if (status === 429 || geminiStatus === 'RESOURCE_EXHAUSTED')
          return {
            code: 'RATE_LIMIT',
            message: `Hit ${product} rate limit.`,
            retryable: true,
            ...(retryAfterSec !== undefined ? { retryAfterSec } : {}),
          };
        if (status >= 500)
          return { code: 'NETWORK', message: `${product} server error. Retry.`, retryable: true };
        return { code: 'UNKNOWN', message: sanitize(`HTTP ${status}`), retryable: false };
      })();
      return { ...base, ...diag };
    }
    case 'thrown': {
      const msg = input.error instanceof Error ? input.error.message : String(input.error);
      return { code: 'UNKNOWN', message: sanitize(`Lookup failed: ${msg}`), retryable: false };
    }
    case 'cooldown':
      // Local client-side pacing (not a provider failure): Define was clicked again within
      // the cooldown window. Reuses RATE_LIMIT so no new code ripples through card/telemetry;
      // wording is distinct from the provider 429 ('Hit Gemini rate limit.').
      return {
        code: 'RATE_LIMIT',
        message: 'Slow down — wait a moment before the next lookup.',
        retryable: true,
      };
  }
}
