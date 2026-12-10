import { createLogger } from '../src/core/log.ts';
import type { LookupEvent, LookupPayload, LookupStream } from '../src/core/ports.ts';
import { createApp } from '../src/http/app.ts';

export const ACCESS_TOKEN = 'a'.repeat(48);

export const VALID_BODY: LookupPayload = {
  word: 'zyzzyva-secret-word',
  context: 'The quick-brown-secret-sentence jumps.',
  url: 'https://secret-host.example/page',
  title: 'Secret page title',
  target: 'en',
  outputFormat: '1. **Eng -> Eng** meaning',
  promptEnvelope: '',
};

export function fakeLookup(events: LookupEvent[]): {
  lookup: LookupStream;
  calls: LookupPayload[];
} {
  const calls: LookupPayload[] = [];
  const lookup: LookupStream = async function* (request) {
    calls.push(request);
    for (const event of events) yield event;
  };
  return { lookup, calls };
}

export function makeApp(lookup: LookupStream, maxBodyBytes = 16 * 1024, maxConcurrent = 2) {
  const lines: string[] = [];
  const app = createApp({
    lookup,
    accessToken: ACCESS_TOKEN,
    log: createLogger((line) => lines.push(line)),
    limits: { maxBodyBytes, maxConcurrent },
  });
  return { app, lines };
}

export const post = (body: string, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    authorization: `Bearer ${ACCESS_TOKEN}`,
    ...headers,
  },
  body,
});

/** Reads a text/event-stream body into [event name, data] pairs. */
export function parseEvents(text: string): { event: string; data: unknown }[] {
  return text
    .split('\n\n')
    .filter((b) => b.trim() !== '')
    .map((b) => ({
      event: /^event: (.+)$/m.exec(b)![1]!,
      data: JSON.parse(/^data: (.+)$/m.exec(b)![1]!) as unknown,
    }));
}
