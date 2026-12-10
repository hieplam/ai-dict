import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mapError } from '../src/domain/error-mapper';

describe('mapError (spec §6.9)', () => {
  it('cooldown -> RATE_LIMIT, retryable, with local pacing wording (not the provider 429 text)', () => {
    const e = mapError({ kind: 'cooldown' });
    expect(e).toMatchObject({ code: 'RATE_LIMIT', retryable: true });
    expect(e.message).toBe('Slow down — wait a moment before the next lookup.');
    expect(e.message).not.toBe('Hit Gemini rate limit.');
  });

  it('no-key → NO_KEY, not retryable', () => {
    expect(mapError({ kind: 'no-key' })).toMatchObject({ code: 'NO_KEY', retryable: false });
  });
  it('HTTP 400 INVALID_ARGUMENT → INVALID_KEY', () => {
    expect(mapError({ kind: 'http', status: 400, geminiStatus: 'INVALID_ARGUMENT' }).code).toBe(
      'INVALID_KEY',
    );
  });
  it('HTTP 401/403 → INVALID_KEY', () => {
    expect(mapError({ kind: 'http', status: 401 }).code).toBe('INVALID_KEY');
    expect(mapError({ kind: 'http', status: 403 }).code).toBe('INVALID_KEY');
  });
  it('geminiStatus UNAUTHENTICATED → INVALID_KEY regardless of HTTP status (e.g. 200)', () => {
    expect(mapError({ kind: 'http', status: 200, geminiStatus: 'UNAUTHENTICATED' }).code).toBe(
      'INVALID_KEY',
    );
  });
  it('geminiStatus PERMISSION_DENIED → INVALID_KEY regardless of HTTP status (e.g. 200)', () => {
    expect(mapError({ kind: 'http', status: 200, geminiStatus: 'PERMISSION_DENIED' }).code).toBe(
      'INVALID_KEY',
    );
  });
  it('HTTP 429 → RATE_LIMIT, retryable, carries retryAfterSec', () => {
    const e = mapError({ kind: 'http', status: 429, retryAfterSec: 30 });
    expect(e).toMatchObject({ code: 'RATE_LIMIT', retryable: true, retryAfterSec: 30 });
  });
  it('HTTP 5xx / offline / timeout → NETWORK, retryable', () => {
    expect(mapError({ kind: 'http', status: 503 })).toMatchObject({
      code: 'NETWORK',
      retryable: true,
    });
    expect(mapError({ kind: 'offline' }).code).toBe('NETWORK');
    expect(mapError({ kind: 'timeout' }).code).toBe('NETWORK');
  });
  it('parse → PARSE, not retryable', () => {
    expect(mapError({ kind: 'parse' })).toMatchObject({ code: 'PARSE', retryable: false });
  });
  it('thrown unknown → UNKNOWN; message ≤200 chars and scrubs key-like tokens', () => {
    const e = mapError({ kind: 'thrown', error: new Error('AIzaSyD' + 'x'.repeat(400)) });
    expect(e.code).toBe('UNKNOWN');
    expect(e.message.length).toBeLessThanOrEqual(200);
    expect(e.message).not.toContain('AIzaSy');
  });
  it('thrown non-Error value → UNKNOWN with stringified message', () => {
    expect(mapError({ kind: 'thrown', error: 'boom' }).message).toContain('boom');
  });
  it('unmapped HTTP status (e.g. 418) → UNKNOWN', () => {
    expect(mapError({ kind: 'http', status: 418 }).code).toBe('UNKNOWN');
  });

  // FIX 2: absent-field contract — retryAfterSec must be ABSENT (not undefined) when no Retry-After
  it('HTTP 429 without retryAfterSec → RATE_LIMIT and retryAfterSec field is ABSENT', () => {
    const e = mapError({ kind: 'http', status: 429 });
    expect(e.code).toBe('RATE_LIMIT');
    expect('retryAfterSec' in e).toBe(false);
  });

  // FIX 3: geminiStatus-only RATE_LIMIT path (status 200 + RESOURCE_EXHAUSTED)
  it('geminiStatus RESOURCE_EXHAUSTED → RATE_LIMIT even when HTTP status is 200', () => {
    expect(mapError({ kind: 'http', status: 200, geminiStatus: 'RESOURCE_EXHAUSTED' }).code).toBe(
      'RATE_LIMIT',
    );
  });
});

describe('mapError — provider-aware wording', () => {
  it('defaults (no provider) keep the original Gemini wording', () => {
    expect(mapError({ kind: 'no-key' }).message).toBe('Add your Gemini API key in Settings.');
    expect(mapError({ kind: 'parse' }).message).toBe('Gemini returned unexpected output.');
    expect(mapError({ kind: 'http', status: 401 }).message).toBe('Google rejected the API key.');
    expect(mapError({ kind: 'http', status: 429 }).message).toBe('Hit Gemini rate limit.');
    expect(mapError({ kind: 'http', status: 500 }).message).toBe('Gemini server error. Retry.');
  });

  it("provider 'openai' names OpenAI in every vendor-specific message", () => {
    expect(mapError({ kind: 'no-key', provider: 'openai' }).message).toBe(
      'Add your OpenAI API key in Settings.',
    );
    expect(mapError({ kind: 'parse', provider: 'openai' }).message).toBe(
      'OpenAI returned unexpected output.',
    );
    expect(mapError({ kind: 'http', status: 401, provider: 'openai' }).message).toBe(
      'OpenAI rejected the API key.',
    );
    expect(mapError({ kind: 'http', status: 429, provider: 'openai' }).message).toBe(
      'Hit OpenAI rate limit.',
    );
    expect(mapError({ kind: 'http', status: 503, provider: 'openai' }).message).toBe(
      'OpenAI server error. Retry.',
    );
  });

  it('provider does not change the error codes, only the wording', () => {
    expect(mapError({ kind: 'http', status: 401, provider: 'openai' }).code).toBe('INVALID_KEY');
    expect(mapError({ kind: 'http', status: 429, provider: 'openai' }).code).toBe('RATE_LIMIT');
  });

  it('thrown message scrubs OpenAI-shaped sk- tokens', () => {
    const e = mapError({ kind: 'thrown', error: new Error('bad key sk-' + 'a'.repeat(40)) });
    expect(e.message).not.toContain('sk-a');
    expect(e.message).toContain('[redacted]');
  });
});

// Helper: read a fixture file and parse JSON (or return raw string for non-JSON)
function fixture(name: string): string {
  return readFileSync(resolve(__dirname, 'fixtures/gemini-responses', name), 'utf-8');
}
interface GeminiErrorBody {
  error: { status: string; code: number; message: string };
}

describe('mapError — fixture-driven (validates fixture content matches mapper assumptions)', () => {
  it('invalid-key-400.json: status=INVALID_ARGUMENT, code=400 → INVALID_KEY', () => {
    const body = JSON.parse(fixture('invalid-key-400.json')) as GeminiErrorBody;
    expect(body.error.code).toBe(400);
    expect(body.error.status).toBe('INVALID_ARGUMENT');
    const result = mapError({
      kind: 'http',
      status: body.error.code,
      geminiStatus: body.error.status,
    });
    expect(result.code).toBe('INVALID_KEY');
    expect(result.retryable).toBe(false);
  });

  it('invalid-key-403.json: status=PERMISSION_DENIED, code=403 → INVALID_KEY', () => {
    const body = JSON.parse(fixture('invalid-key-403.json')) as GeminiErrorBody;
    expect(body.error.code).toBe(403);
    expect(body.error.status).toBe('PERMISSION_DENIED');
    const result = mapError({
      kind: 'http',
      status: body.error.code,
      geminiStatus: body.error.status,
    });
    expect(result.code).toBe('INVALID_KEY');
    expect(result.retryable).toBe(false);
  });

  it('rate-limit-429.json: status=RESOURCE_EXHAUSTED, code=429 → RATE_LIMIT', () => {
    const body = JSON.parse(fixture('rate-limit-429.json')) as GeminiErrorBody;
    expect(body.error.code).toBe(429);
    expect(body.error.status).toBe('RESOURCE_EXHAUSTED');
    const result = mapError({
      kind: 'http',
      status: body.error.code,
      geminiStatus: body.error.status,
    });
    expect(result.code).toBe('RATE_LIMIT');
    expect(result.retryable).toBe(true);
  });

  it('server-5xx.json: status=INTERNAL, code=500 → NETWORK', () => {
    const body = JSON.parse(fixture('server-5xx.json')) as GeminiErrorBody;
    expect(body.error.code).toBe(500);
    const result = mapError({
      kind: 'http',
      status: body.error.code,
      geminiStatus: body.error.status,
    });
    expect(result.code).toBe('NETWORK');
    expect(result.retryable).toBe(true);
  });

  it('malformed.txt: non-JSON content maps to PARSE error', () => {
    const raw = fixture('malformed.txt');
    // Simulate what a real adapter would do: JSON.parse throws → kind: 'parse'
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    expect(() => JSON.parse(raw)).toThrow();
    const result = mapError({ kind: 'parse' });
    expect(result.code).toBe('PARSE');
    expect(result.retryable).toBe(false);
  });

  it('success.json: well-formed response has no error field (candidates only)', () => {
    const body = JSON.parse(fixture('success.json')) as Record<string, unknown>;
    expect(body).not.toHaveProperty('error');
    expect(Array.isArray(body['candidates'])).toBe(true);
  });

  it('prompt-injection.json: response body contains injected markup but has no error field', () => {
    const body = JSON.parse(fixture('prompt-injection.json')) as Record<string, unknown>;
    // The fixture is a valid Gemini response, not an HTTP error — no error field present
    expect(body).not.toHaveProperty('error');
    const candidates = body['candidates'] as Array<{ content: { parts: Array<{ text: string }> } }>;
    const text = candidates[0]!.content.parts[0]!.text;
    // The raw markdown contains injected content — the adapter/renderer must sanitize it
    expect(text).toContain('<script>');
    expect(text).toContain('javascript:');
  });
});

describe('mapError — vendor diagnostic fields (adr-20260618)', () => {
  it('HTTP 5xx attaches httpStatus + vendorStatus + vendorMessage', () => {
    const e = mapError({
      kind: 'http',
      status: 503,
      geminiStatus: 'UNAVAILABLE',
      vendorMessage: 'The model is overloaded. Please try again later.',
    });
    expect(e).toMatchObject({
      code: 'NETWORK',
      httpStatus: 503,
      vendorStatus: 'UNAVAILABLE',
      vendorMessage: 'The model is overloaded. Please try again later.',
    });
  });

  it('attaches httpStatus to every http-mapped error (e.g. 401 INVALID_KEY)', () => {
    expect(mapError({ kind: 'http', status: 401 }).httpStatus).toBe(401);
  });

  it('native vendorStatus flows into diag (e.g. Anthropic rate_limit_error)', () => {
    const e = mapError({
      kind: 'http',
      status: 429,
      provider: 'anthropic',
      vendorStatus: 'rate_limit_error',
      vendorMessage: 'slow down',
      retryAfterSec: 7,
    });
    expect(e).toMatchObject({
      code: 'RATE_LIMIT',
      retryAfterSec: 7,
      vendorStatus: 'rate_limit_error',
      vendorMessage: 'slow down',
    });
  });

  it('vendorStatus takes precedence over geminiStatus when both supplied', () => {
    const e = mapError({
      kind: 'http',
      status: 503,
      geminiStatus: 'UNAVAILABLE',
      vendorStatus: 'overloaded_error',
    });
    expect(e.vendorStatus).toBe('overloaded_error');
  });

  it('scrubs key-like tokens from vendorMessage', () => {
    const e = mapError({
      kind: 'http',
      status: 500,
      vendorMessage: 'boom AIzaSy' + 'x'.repeat(20),
    });
    expect(e.vendorMessage).not.toContain('AIzaSy');
    expect(e.vendorMessage).toContain('[redacted]');
  });

  it('caps vendorMessage length at 200 chars', () => {
    const e = mapError({ kind: 'http', status: 500, vendorMessage: 'x'.repeat(400) });
    expect((e.vendorMessage ?? '').length).toBeLessThanOrEqual(200);
  });

  it('omits vendorStatus/vendorMessage when not supplied, but http still carries httpStatus', () => {
    const e = mapError({ kind: 'http', status: 500 });
    expect(e.httpStatus).toBe(500);
    expect('vendorStatus' in e).toBe(false);
    expect('vendorMessage' in e).toBe(false);
  });

  it('non-http errors carry no vendor diagnostic fields', () => {
    const e = mapError({ kind: 'offline' });
    expect('httpStatus' in e).toBe(false);
    expect('vendorStatus' in e).toBe(false);
    expect('vendorMessage' in e).toBe(false);
  });
});

describe('mapError — BILLING (D1: billing/quota exhaustion)', () => {
  it('OpenAI insufficient_quota (429 + vendorStatus) → BILLING, not retryable, honest copy', () => {
    const e = mapError({
      kind: 'http',
      status: 429,
      provider: 'openai',
      vendorStatus: 'insufficient_quota',
      vendorMessage: 'You exceeded your current quota, please check your plan and billing details.',
    });
    expect(e).toMatchObject({ code: 'BILLING', retryable: false });
    expect(e.message).toContain('OpenAI');
    expect(e.message.toLowerCase()).toContain('credit');
    expect(e.message).not.toContain('rate limit');
    expect(e.message).not.toBe('Hit OpenAI rate limit.');
  });

  it('Anthropic credit-balance 400 (status + invalid_request_error + message content) → BILLING', () => {
    const e = mapError({
      kind: 'http',
      status: 400,
      provider: 'anthropic',
      vendorStatus: 'invalid_request_error',
      vendorMessage:
        'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.',
    });
    expect(e).toMatchObject({ code: 'BILLING', retryable: false });
    expect(e.message).toContain('Claude');
    expect(e.message).not.toContain('HTTP 400');
  });

  it('an ordinary malformed 400 (no credit/billing wording) stays UNKNOWN, not BILLING', () => {
    const e = mapError({
      kind: 'http',
      status: 400,
      provider: 'anthropic',
      vendorStatus: 'invalid_request_error',
      vendorMessage: 'max_tokens: field required',
    });
    expect(e.code).toBe('UNKNOWN');
  });

  it('BILLING carries the standard http diag fields (httpStatus/vendorStatus/vendorMessage)', () => {
    const e = mapError({
      kind: 'http',
      status: 429,
      provider: 'openai',
      vendorStatus: 'insufficient_quota',
      vendorMessage: 'quota exceeded',
    });
    expect(e).toMatchObject({
      httpStatus: 429,
      vendorStatus: 'insufficient_quota',
      vendorMessage: 'quota exceeded',
    });
  });

  it('a real Anthropic rate_limit_error (429) is unaffected — still RATE_LIMIT, not BILLING', () => {
    const e = mapError({
      kind: 'http',
      status: 429,
      provider: 'anthropic',
      vendorStatus: 'rate_limit_error',
      vendorMessage: 'slow down',
    });
    expect(e.code).toBe('RATE_LIMIT');
  });

  // F1 (adversarial review): the Anthropic billing branch must be gated on
  // input.provider === 'anthropic' — an OpenAI 400 with the SAME status/vendorStatus/message
  // shape must never be misclassified as BILLING just because it resembles Anthropic's signature.
  it('F1: OpenAI 400 invalid_request_error mentioning "billing" is NOT gated to anthropic-only branch → stays UNKNOWN', () => {
    const e = mapError({
      kind: 'http',
      status: 400,
      provider: 'openai',
      vendorStatus: 'invalid_request_error',
      vendorMessage: "Invalid value for 'billing_profile': must be a string.",
    });
    expect(e.code).not.toBe('BILLING');
    expect(e.code).toBe('UNKNOWN');
  });

  // F2 (adversarial review): the regex must not fire on the bare substring "billing" in an
  // unrelated validation message — only the specific "credit balance" phrase should qualify.
  it('F2: Anthropic 400 mentioning bare "billing" in an unrelated validation error stays UNKNOWN, not BILLING', () => {
    const e = mapError({
      kind: 'http',
      status: 400,
      provider: 'anthropic',
      vendorStatus: 'invalid_request_error',
      vendorMessage: 'billing_address: field is not allowed for this endpoint',
    });
    expect(e.code).not.toBe('BILLING');
    expect(e.code).toBe('UNKNOWN');
  });

  it('genuinely invalid keys stay INVALID_KEY, never BILLING (contrast fixtures)', () => {
    const anthropic401 = mapError({
      kind: 'http',
      status: 401,
      provider: 'anthropic',
      vendorMessage: 'API key is invalid.',
    });
    expect(anthropic401.code).toBe('INVALID_KEY');

    const openai401 = mapError({
      kind: 'http',
      status: 401,
      provider: 'openai',
      vendorStatus: 'invalid_api_key',
    });
    expect(openai401.code).toBe('INVALID_KEY');
  });
});

describe('custom provider errors (S3)', () => {
  it('maps no-key to a message about the server URL and the access token', () => {
    const e = mapError({ kind: 'no-key', provider: 'custom' });
    expect(e.code).toBe('NO_KEY');
    expect(e.message).toContain('access token');
  });

  it('maps 401 to INVALID_KEY and 429 to RATE_LIMIT with the custom wording', () => {
    expect(mapError({ kind: 'http', status: 401, provider: 'custom' }).code).toBe('INVALID_KEY');
    const r = mapError({ kind: 'http', status: 429, provider: 'custom', retryAfterSec: 5 });
    expect(r.code).toBe('RATE_LIMIT');
    expect(r.message).toContain('Custom server');
  });
});
