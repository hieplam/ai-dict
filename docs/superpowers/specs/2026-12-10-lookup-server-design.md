# Lookup server and custom provider — design

Epic: #211. Decision record: `docs/adr/0002-owner-only-lookup-server.md`. Plan:
`docs/superpowers/plans/2026-12-10-lookup-server.md`.

## 1. Names

One name for one item, in code, docs and tests:

- **lookup server** — the HTTP program in `packages/server`.
- **custom provider** — the fourth value of `Provider`: `'custom'`. Its label in the options page
  is "Custom server".
- **server URL** — the base URL that the user enters, for example `https://dict.example.com`.
- **access token** — the secret that the lookup server checks on every lookup request.
- **tunnel token** — the Cloudflare secret that `cloudflared` uses to open the tunnel.

## 2. Ratified goal (owner, 2026-12-10)

| #   | What the owner sees                                                                                                                                                                                                                                                 | Oracle                                                                                                                 | Threshold                                                                             | Ratchet              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------- |
| 1   | `POST /lookup` on the owner's machine streams a definition from Claude Sonnet                                                                                                                                                                                       | Live run of `bun run server:check` against the real lookup server and the real Claude login; it asserts structure only | at least 2 `delta` events, then one `done` event                                      | none (new behaviour) |
| 2   | A request with no access token, or a wrong one, gets HTTP 401 and `query()` does not run                                                                                                                                                                            | Test on the real HTTP app with a counting fake of `query()`                                                            | status 401, 0 calls                                                                   | none (new behaviour) |
| 3   | The options page shows no custom server control until the owner enters the Konami code. Then the Developer panel shows the fields "Server URL" and "Access token". After the owner saves both, select → Define shows the card with the server's answer              | Playwright e2e: the built extension calls a real local HTTP server process (real routes and auth, fake Claude)         | 0 custom server controls before the code; the card shows the text the server streamed | none (new behaviour) |
| 4   | The same lookup works through the public hostname of the Cloudflare tunnel                                                                                                                                                                                          | `bun run server:check --url <public hostname>` on the owner's machine                                                  | same lines as row 1, through the hostname                                             | none (new behaviour) |
| 5   | The access token and the server URL stay in the service worker and the options page: the content script, a backup file, an error report and the logs never hold them, while the provider shows as configured. The extension package holds no server name or address | Unit and wire-schema contract tests plus the e2e of row 3                                                              | `configuredProviders` contains `custom`; 0 places hold the token or the URL           | none (new behaviour) |

Acceptance bar and scope: see the epic body.

## 3. The lookup server (`packages/server`, package `@ai-dict/server`)

### 3.1 Layout and dependency rule

```
packages/server/
  src/main.ts              composition root: reads the config, builds the app, listens
  src/config.ts            reads and validates the environment (zod)
  src/http/app.ts          createApp({ lookup, accessToken, log, limits }) -> Hono app
  src/http/sse.ts          writes Server-Sent Events
  src/claude/claude-lookup.ts   the ONLY file that imports @anthropic-ai/claude-agent-sdk
  src/core/ports.ts        LookupStream port: (request, signal) -> AsyncIterable<LookupEvent>
  src/core/log.ts          JSON log lines
  scripts/check.ts         the live check (goal rows 1 and 4)
  scripts/tunnel.ts        starts the lookup server and cloudflared (goal row 4)
  .env.example
```

One direction: `http` and `claude` import `core`; `core` imports nothing of the two; only
`main.ts` imports all. The server imports `buildPrompt` and the request type from `@ai-dict/app`,
so the card format of a server answer is the same as for a direct provider. `@ai-dict/app` never
imports the server.

Runtime: Bun (`bun packages/server/src/main.ts`). If the claude binary of the SDK does not start
under Bun on Windows, the task uses Node (as `excalibur` does) and records the evidence.

### 3.2 HTTP contract

| Request                                                                         | Answer                                                    |
| ------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `GET /healthz`                                                                  | 200 `{"status":"ok"}`. No access token. No Claude call.   |
| `POST /lookup` with no `Authorization: Bearer <access token>`, or a wrong token | 401 `{"message":"Unauthorized"}`. `query()` does not run. |
| `POST /lookup`, body larger than 16 KB                                          | 413                                                       |
| `POST /lookup`, body that is not the lookup request shape                       | 400                                                       |
| `POST /lookup` while `MAX_CONCURRENT_LOOKUPS` (default 2) lookups run           | 429 with `Retry-After: 5`                                 |
| `POST /lookup`, valid                                                           | 200 `text/event-stream` (below)                           |
| every other path                                                                | 404                                                       |

The body of `POST /lookup` is the `LookupRequest` of `packages/app/src/domain/types.ts` without
the field `provider`: `word`, `context`, `url`, `title`, `target`, `outputFormat`,
`promptEnvelope`, and the optional `forceLiteral`, `sourceLang`, `refine`. A strict zod schema
rejects every other key.

The event stream:

```
event: delta
data: {"text":"<the new characters>"}

event: done
data: {"model":"<the model id that answered>"}
```

A failure after the stream started is one last event `event: error` with
`data: {"code":"TIMEOUT"}` or `data: {"code":"UPSTREAM"}`. The `code` is a fixed word. The stream
never holds an error text of the SDK.

The lookup server compares the access token in constant time. It refuses to start when
`LOOKUP_ACCESS_TOKEN` has fewer than 32 characters.

### 3.3 The Claude adapter

One `query()` call for each lookup, with the options that `excalibur` proved
(`excalibur/src/adapters/claude/claude-assistant.ts`):

- `model`: `CLAUDE_MODEL`, default `sonnet`.
- `includePartialMessages: true`: each `stream_event` with a text delta becomes one `delta` event.
- `tools: []`, `mcpServers: {}`, `strictMcpConfig: true`, `settingSources: []`,
  `permissionMode: 'dontAsk'`, `maxTurns: 1`, `persistSession: false`: the model can only answer
  with text. Text of a web page cannot make it run a tool.
- `cwd`: an empty folder. `env`: an allowlist (PATH, the home and temp folder names) plus
  `CLAUDE_CODE_OAUTH_TOKEN` when the config sets it, and `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`.
  No `ANTHROPIC_API_KEY`, no access token and no tunnel token reaches the subprocess.
- `abortController`: `CLAUDE_TIMEOUT_MS` (default 60000), and the abort of the HTTP request.
- The `query` function is injected, so a test gives a fake.

### 3.4 Configuration (environment, `packages/server/.env` is gitignored)

| Name                      | Default                          | Meaning                                                   |
| ------------------------- | -------------------------------- | --------------------------------------------------------- |
| `PORT`                    | 8787                             | the port on 127.0.0.1                                     |
| `LOOKUP_ACCESS_TOKEN`     | required                         | the access token, at least 32 characters                  |
| `CLAUDE_MODEL`            | `sonnet`                         | the model                                                 |
| `CLAUDE_TIMEOUT_MS`       | 60000                            | the time limit of one lookup                              |
| `MAX_CONCURRENT_LOOKUPS`  | 2                                | the number of lookups at the same time                    |
| `CLAUDE_CODE_OAUTH_TOKEN` | not set                          | not set: the claude binary uses the login of this machine |
| `CLOUDFLARE_TUNNEL_TOKEN` | needed by the tunnel script only | the tunnel token                                          |
| `LOOKUP_SERVER_URL`       | `http://127.0.0.1:8787`          | the URL that the live check calls                         |

The lookup server listens on 127.0.0.1 only. `cloudflared` connects to that port.

### 3.5 Log rule

A log line `lookup.done` holds: outcome, model, duration, number of deltas, number of characters,
cost. It never holds the word, the sentence, the page URL, the answer, a token or an SDK error text.

## 4. The custom provider (extension)

### 4.1 Core (`packages/app`)

- `Provider` becomes `'gemini' | 'openai' | 'anthropic' | 'custom'`. `PROVIDERS`, the selector's
  `PROVIDER_ORDER` and the wire `ProviderEnum` get the new value. The wire-schema snapshot changes
  by exactly this enum value. `packages/app/src/ports.ts` does not change.
- `Settings` gets `customServerUrl: string` and `customServerToken: string`.
  `configuredProvidersFor` and `hasKeyFor` count the custom provider as configured when both are
  set. `PublicSettings` gets no new field: the content script learns only that `custom` is in
  `configuredProviders`.
- `CustomLookupClient` (`packages/app/src/app/custom-lookup-client.ts`) implements `LookupClient`:
  it posts the request to `<server URL>/lookup` with the bearer header, reads the event stream,
  calls `onChunk` with the accumulated text (with the same handling of the `DEFINED_AS`,
  `TRANSLATION` and `RELATED` signal lines as the Gemini streaming path), and returns a
  `LookupResult` with `provider: 'custom'` and the model of the `done` event.
- Error mapping through `mapError`: no URL or no token → `NO_KEY`; 401 → `INVALID_KEY`; 429 →
  `RATE_LIMIT`; an `error` event, another status or a broken stream → the existing mapped codes;
  the display name of the provider is "Custom server".
- Server URL rule (pure function in `domain/`): `https://` with any host, or `http://` with the
  host `localhost` or `127.0.0.1`. One trailing slash is removed. Every other value is refused
  in the options page.
- The backup file, the history export and an error report never hold the access token or the
  server URL.

### 4.2 Shells

- Chrome `sw.ts` builds the `CustomLookupClient` with `fetch` and a getter that reads the two
  settings. Safari `sw.ts` does the same, so both shells compile; the Safari options page gets the
  same form because the form is the shared `settings-form` component.
- `settings-form` (owner ruling 2026-12-10: the feature is hidden): the provider select does NOT
  change. The Developer panel, which only the Konami code reveals (`KONAMI_SEQUENCE` in
  `settings-form.ts`), gets two fields: "Server URL" and "Access token" (a password field). Before
  the code, the options page shows no custom server control and no text that names the feature.
  Paperlight tokens only.
- Which provider answers: when both fields are saved, the service worker's `getProvider` returns
  `custom`, so the lookup server answers. The custom server is outside the fallback pool (owner
  ruling 2026-12-11): when it fails, the card shows its error and no other provider is tried, and
  a failure of another provider never sends the lookup to it. When a field is empty, the stored provider answers as today. The stored
  `provider` value is never `custom`.
- The extension package holds no server name or address: no default, no placeholder with a real
  host, no build-time value. The server URL exists only in `chrome.storage.local` after the owner
  typed it.
- Chrome and Safari manifests: `connect-src` gains `https: http://localhost:* http://127.0.0.1:*`.
- `rule-api-key-isolation`: the token is read only in `sw.ts` and `options.ts`, which the scanner
  already allows.

### 4.3 Product documents

`PRIVACY.md` and `docs/ROADMAP.md` §3 rule 1 state the exception of ADR 0002 in one neutral
sentence each (Developer mode can send a lookup to a server URL that the user entered), because
the privacy text must stay true. `README.md` and the landing page do not name the feature: it is
hidden. C3 gets the new component through the `c3` CLI.

## 5. The tunnel

`bun run server:tunnel` starts the lookup server, then `cloudflared tunnel --no-autoupdate run`
with the tunnel token in the environment variable `TUNNEL_TOKEN` (never on the command line, where
the process list shows it). It prints `TUNNEL UP` after the cloudflared log shows a registered
connection, and it stops both processes on Ctrl+C. The public hostname belongs to the tunnel in the
owner's Cloudflare account and points at `http://127.0.0.1:8787`.

## 6. The live check (`bun run server:check [--url <base URL>]`)

It calls the URL of `--url`, else `LOOKUP_SERVER_URL`, with the access token of the environment,
and prints one line for each fact:

```
LOOKUP PASS healthz
LOOKUP PASS unauthorized 401
LOOKUP PASS stream deltas=<n> chars=<n>
LOOKUP PASS done model=<id>
```

or `LOOKUP FAIL <fact>: <reason>` and exit code 1. It asserts structure only (the count of deltas,
a non-empty text, a `done` event), never the wording. It never prints the URL or a token.

## 7. What CI runs, and what only the owner's machine runs

CI has no Claude login and no tunnel. CI runs the unit tests of the server (fake `query()`), the
unit tests of the custom provider and the Playwright e2e of goal row 3 (fake Claude behind the real
HTTP app). Goal rows 1 and 4 run on the owner's machine through the goal check.
