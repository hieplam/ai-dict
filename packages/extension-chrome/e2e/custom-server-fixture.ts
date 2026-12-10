/**
 * Fixture for the custom server e2e (task S4): the real HTTP app of `@ai-dict/server` (real routes,
 * real access token check, real event stream) with a fake lookup in place of Claude. The fake
 * streams a fixed card text in three deltas, so the card text in the page can only come from this
 * server. The server listens on a free port that the operating system gives (port 0), on 127.0.0.1.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import { createApp } from '../../server/src/http/app';
import { createLogger } from '../../server/src/core/log';
import type { LookupEvent } from '../../server/src/core/ports';

/** The fixed access token of the fixture server (at least 32 characters, like the real one). */
export const FIXTURE_TOKEN = 'e2e-fixture-access-token-0123456789abcdef';

/** The three deltas of the fake answer. Together they are the card text that the specs assert. */
export const FIXTURE_DELTAS = [
  '## bank\nA rising slope ',
  'of earth beside a river, ',
  'answered by the fixture lookup server.',
] as const;
export const FIXTURE_TEXT = FIXTURE_DELTAS.join('');

export interface FixtureServer {
  /** The base URL, for example http://127.0.0.1:54321 (the port is chosen by the operating system). */
  readonly url: string;
  /** How many lookups reached the fake lookup (a request with a wrong token never does). */
  lookupCalls(): number;
  close(): Promise<void>;
}

/** Hands one Node request to the Fetch API handler of the app and streams the answer back. */
async function handle(
  fetchApp: (request: Request) => Response | Promise<Response>,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const request = new Request(`http://${req.headers.host ?? '127.0.0.1'}${req.url ?? '/'}`, {
    method: req.method ?? 'GET',
    headers: req.headers as Record<string, string>,
    ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' } : {}),
  } as RequestInit);
  const response = await fetchApp(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (!response.body) {
    res.end();
    return;
  }
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    res.write(chunk);
  }
  res.end();
}

export async function startFixtureServer(): Promise<FixtureServer> {
  let calls = 0;
  const app = createApp({
    // eslint-disable-next-line @typescript-eslint/require-await -- an async generator is the port shape
    lookup: async function* (): AsyncGenerator<LookupEvent> {
      calls += 1;
      for (const text of FIXTURE_DELTAS) yield { type: 'delta', text };
      yield { type: 'done', model: 'fixture-model' };
    },
    accessToken: FIXTURE_TOKEN,
    log: createLogger(() => undefined),
    limits: { maxBodyBytes: 16 * 1024, maxConcurrent: 2 },
  });
  const server = createServer((req, res) => {
    handle(app.fetch, req, res).catch(() => res.destroy());
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    lookupCalls: () => calls,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
        // Close the idle keep-alive connections so close() does not wait for them.
        (server as unknown as { closeAllConnections?: () => void }).closeAllConnections?.();
      }),
  };
}
