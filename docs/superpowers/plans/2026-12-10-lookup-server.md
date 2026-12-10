# Plan — lookup server and custom provider

Epic: #211. Spec: `docs/superpowers/specs/2026-12-10-lookup-server-design.md` (cited below as
"spec"). ADR: `docs/adr/0002-owner-only-lookup-server.md`.

## How to read this plan

- This file wins over the copy of a section in an issue.
- One section is one task and one PR. Each task follows `CLAUDE.md` and
  `docs/git-conventions.md` (worktree, Conventional Commits, "Testing performed", merge only after
  `gh pr checks` is green).
- The evidence of each task goes into `docs/superpowers/plans/2026-12-10-lookup-server-evidence.md`,
  one `## <task id>` section, and into the `## Verify` section of its PR (Red, Green and Stub
  check, each with its literal output).
- Every row is new behaviour: `Ratchet: none (new behaviour)` for each task.
- Secrets: read `packages/server/.env` only through the program. Never print, commit or paste the
  tunnel token, the access token or the public hostname.
- `allowsSchemaChange`: no task changes `packages/app/src/ports.ts`.

## S1 - Lookup server streams a lookup through query()

Files: `packages/server/**` (new: `package.json`, `tsconfig.json`, `vitest.config.ts` with a 90 %
floor, `src/main.ts`, `src/config.ts`, `src/http/app.ts`, `src/http/sse.ts`,
`src/claude/claude-lookup.ts`, `src/core/ports.ts`, `src/core/log.ts`, `scripts/check.ts`,
`.env.example`, tests), root `package.json` (scripts `server:start`, `server:check`),
`.gitignore` (`packages/server/.env`), `eslint.config.mjs`/`knip` config and
`.github/workflows/ci.yml` when a gate needs the new package, `scripts/hard-rule/check-dep-direction.mjs`
(only `src/claude/` imports the SDK; `@ai-dict/app` never imports the server), C3 through the CLI.

Steps:

1. Read spec sections 3 and 6, and `excalibur/src/adapters/claude/claude-assistant.ts`
   (`C:/Users/lamhi/Downloads/repo/excalibur`) for the proven `query()` options.
2. Write the failing tests first: `packages/server/test/app.test.ts` drives `createApp` with a fake
   lookup stream and asserts the contract table of spec 3.2 except the 401 rows (task S2):
   `/healthz`, 400, 413, 404, and the event stream (`delta` events in order, one `done`, an
   `error` event with a fixed code when the stream throws). `packages/server/test/claude-lookup.test.ts`
   gives a fake `query` function and asserts the options of spec 3.3 and the mapping of
   `stream_event` text deltas to `delta` events, of the result message to `done`, and of a timeout
   to `TIMEOUT`. A log test asserts that no log line holds the word or the sentence (spec 3.5).
3. Build the server. Reuse `buildPrompt` of `@ai-dict/app`.
4. Write `scripts/check.ts` (spec 6). In this task it prints the lines `healthz`, `stream` and
   `done`; task S2 adds the line `unauthorized`.
5. Start the server (`bun run server:start` with a `packages/server/.env` that holds a random
   access token of 48 characters that the task creates), and run the live check.

### Verify

- **Goal:** row 1 — `POST /lookup` on the owner's machine streams a definition from Claude Sonnet.
- **Red:** `bun run --filter @ai-dict/server test` before the build fails: the package does not
  exist ("No packages matched the filter"). `bun run server:check` fails: "Script not found".
- **Green:** `bun run --filter @ai-dict/server test -- --coverage` exits 0 with every threshold met.
  With the server running, `bun run server:check` prints `LOOKUP PASS healthz`,
  `LOOKUP PASS stream deltas=<n> chars=<n>` with n ≥ 2, and `LOOKUP PASS done model=<id>` where the
  id contains `sonnet`; exit code 0. `bun run lint`, `bun run typecheck`, `bun run format:check`
  and `bunx knip` exit 0.
- **Stub check:** a `claude-lookup.ts` that yields nothing gives `LOOKUP FAIL stream: 0 deltas`,
  and one that yields a fixed text with no SDK call fails the fake-`query` test that counts 1 call
  with `model: 'sonnet'`. A live check that does not reach Claude cannot print a model id.
- **Ratchet:** none (new behaviour).

## S2 - Access token guard and request limits

Files: `packages/server/src/http/app.ts`, `src/http/auth.ts` (new), `src/config.ts`,
`scripts/check.ts`, tests.

Steps: failing tests first in `packages/server/test/auth.test.ts`: no header, a wrong token, a
token of another length and the scheme `Basic` each get 401 and the counting fake of the lookup
stream has 0 calls; the correct token gets 200 and 1 call; a third lookup while 2 run gets 429 with
`Retry-After`; the config refuses a token shorter than 32 characters; `/healthz` needs no token.
Then build: constant-time compare (`crypto.timingSafeEqual` on equal-length digests), the
concurrency counter (released on end, error and client abort), and the check line
`LOOKUP PASS unauthorized 401`.

### Verify

- **Goal:** row 2 — a request with no access token, or a wrong one, gets HTTP 401 and `query()`
  does not run.
- **Red:** `bun run --filter @ai-dict/server test auth` fails: the request without a token gets
  200 and the fake has 1 call.
- **Green:** the same command exits 0. With the server running, `bun run server:check` prints the
  4 lines of spec 6, including `LOOKUP PASS unauthorized 401`. Coverage, lint, typecheck and
  format gates exit 0.
- **Stub check:** an auth function that always allows fails the four 401 cases. One that always
  refuses fails the "correct token gets 200 and 1 call" case and the live line `stream`.
- **Ratchet:** none (new behaviour).

## S3 - Custom provider in the core and the service workers

Files: `packages/app/src/domain/types.ts`, `domain/error-mapper.ts`, `domain/custom-server-url.ts`
(new), `app/custom-lookup-client.ts` (new), `app/lookup-client-selector.ts`, `app/backup.ts`,
`app/error-reporter.ts`, `wire.ts`, `wire-schema.snapshot.json`, `index.ts`, tests and fakes;
`packages/extension-chrome/src/sw.ts`, `options.ts`, `adapters/chrome-storage-store.ts`; the same
three files of `packages/extension-safari`. No change of `ports.ts`. No options UI yet (task S4).

Steps: failing tests first, per spec 4.1: `custom-lookup-client.test.ts` (request URL, bearer
header, body without `provider`; `onChunk` receives growing text; the result has
`provider: 'custom'` and the model of `done`; 401 → `INVALID_KEY`, 429 → `RATE_LIMIT`, an `error`
event and a stream that ends without `done` → a mapped error; no URL or token → `NO_KEY`; caller
abort propagates), `custom-server-url.test.ts` (the URL rule), `types` tests
(`configuredProvidersFor`, `hasKeyFor`), wire-schema tests (`custom` accepted; a message that
carries `customServerToken` rejected), backup test (a settings object with the token gives a
backup with no token). Then build, and wire the client into both service workers. Share the SSE
frame reading with `gemini-streaming.ts` when that needs no behaviour change of the Gemini path.

### Verify

- **Goal:** row 5 — the access token stays in the service worker and the options page, while the
  provider shows as configured. Also the client half of row 3.
- **Red:** `bun run --filter @ai-dict/app test custom` fails: the modules do not exist.
  `bun run --filter @ai-dict/app test wire-schema` fails on "accepts provider custom".
- **Green:** `bun run --filter '*' test -- --coverage` exits 0 in every package;
  `bun run typecheck`, `bun run lint`, `bun run format:check`, `bunx knip`, `bun run build:chrome`
  and `bun run build:safari` exit 0.
- **Stub check:** a `CustomLookupClient` that returns a fixed result fails the tests of the request
  URL, the header and `onChunk`. A `configuredProvidersFor` without the new branch fails
  "`custom` is configured when URL and token are set". A backup that copies every settings field
  fails the token test.
- **Ratchet:** none (new behaviour).

## S4 - Hidden custom server fields in the Developer panel, the manifests and the documents

Files: `packages/app/src/ui/settings-form.ts` and its tests, both `options.ts`, both `sw.ts`
(`getProvider`), `packages/app/src/app/backup.ts` and `app/error-reporter.ts` with their tests
(server URL), both `manifest.json` (`connect-src`),
`packages/extension-chrome/e2e/custom-server.spec.ts` (new), `e2e/custom-server-fixture.ts` (new:
starts `createApp` of `@ai-dict/server` on a free port with a fixed access token and a fake lookup
stream that streams a fixed card text in 3 deltas), `docs/testing/e2e-case-inventory.md`,
`PRIVACY.md`, `docs/ROADMAP.md` §3 rule 1, `design-system` docs when the form gains a pattern, C3
through the CLI. Not `README.md` and not the landing page: the feature is hidden (spec 4.2, 4.3).

Steps: failing e2e first, 4 cases. Case 1 (hidden): the options page, before the Konami code,
has no "Server URL" field, no "Access token" field and no text "Custom server"; the provider
select has exactly the 3 options of today. Case 2 (lookup): the spec enters the Konami code (as
`e2e/advanced-prompt.spec.ts` does), fills the two fields of the Developer panel with the fixture
URL and the access token, saves, selects a word on a fixture page, clicks Define and expects the
card to show the fixture text. Case 3 (wrong token): expects the invalid-key error state. Case 4
(isolation): `chrome.storage.local` read from the service worker holds the token and the URL; the
settings reply in a content-script context holds `configuredProviders` with `custom` and neither
value; a backup file made in the options page holds neither value. Unit tests first too:
`getProvider` returns `custom` only when both values are set; a backup and an error report hold
no server URL. Then build the two fields (URL rule of spec 4.1, password field, labels,
accessibility as the other key fields), the `getProvider` rule, the manifests and the documents.
Add a test that the built `dist` of the extension holds no host of the fixture or of
`packages/server/.env`: the only URLs in `dist` are the ones of `master` today.

### Verify

- **Goal:** row 3 — no custom server control before the Konami code; after it, the owner saves the
  server URL and the access token, and select → Define shows the card with the server's answer.
  Also the e2e half of row 5.
- **Red:** `cd packages/extension-chrome && bunx playwright test custom-server` fails: after the
  Konami code the Developer panel has no field "Server URL".
- **Green:** `bun run build:chrome:e2e`, then the same Playwright command prints `4 passed`; the
  full `bun run e2e:chrome` passes; the coverage, lint (with the token-law and key-isolation
  scanners), typecheck, format and knip gates exit 0.
- **Stub check:** a fixture server is the only source of the asserted card text, so a form that
  saves nothing, a service worker that does not call the server, or a `connect-src` list without
  the local address each fail case 2. A form that always shows the fields fails case 1. A server
  reply path that ignores the token fails case 3. A backup that copies every field fails case 4.
- **Ratchet:** none (new behaviour).

## S5 - Tunnel script and the check through the public hostname

Files: `packages/server/scripts/tunnel.ts` (new), its test with a stand-in for the cloudflared
executable, root `package.json` (`server:tunnel`), `packages/server/.env.example`,
`packages/server/README.md` (how the owner makes the tunnel and the `.env` file).

Steps: failing test first: with a stand-in executable (path from `CLOUDFLARED_BIN`) that records
its arguments and environment and prints "Registered tunnel connection", the script starts the
server, passes the tunnel token only as `TUNNEL_TOKEN` in the environment (the argument list holds
no token), prints `TUNNEL UP`, and stops both processes on a stop signal; without
`CLOUDFLARE_TUNNEL_TOKEN` it prints `TUNNEL FAIL give CLOUDFLARE_TUNNEL_TOKEN` and exits 1. Then
build. Then the live part, which needs the owner's `packages/server/.env` with
`CLOUDFLARE_TUNNEL_TOKEN` and the public URL in `LOOKUP_PUBLIC_URL`: when the file lacks them,
release the task with `--needs-human` and name the two values.

### Verify

- **Goal:** row 4 — the same lookup works through the public hostname of the Cloudflare tunnel.
- **Red:** `bun run server:tunnel` fails: "Script not found".
- **Green:** `bun run --filter @ai-dict/server test tunnel` exits 0. With `bun run server:tunnel`
  running and printing `TUNNEL UP`, `bun run server:check --url-from LOOKUP_PUBLIC_URL` prints the
  4 `LOOKUP PASS` lines of spec 6 and exits 0.
- **Stub check:** a script that prints `TUNNEL UP` and starts nothing fails the stand-in test
  (no recorded start) and the live check (the hostname answers with a Cloudflare error, so
  `LOOKUP FAIL healthz`).
- **Ratchet:** none (new behaviour).

## S6 - Goal manifest and goal check

Files: `goals/2026-12-10-lookup-server.json` (new), `scripts/goal-check.mjs` (new, after the tool
of the same name in `excalibur`), its test, root `package.json` (`goal:check`).

Steps: one manifest entry for each of the 5 goal rows, each with its commands and anchored expected
lines (rows 1 and 4: the live check; row 2: the auth test; row 3: the Playwright spec; row 5: the
unit tests and e2e case 3). `scripts/goal-check.mjs` without a manifest argument exits 2. Run it
with the server and the tunnel running. Run `E check <task> --dry-run` on every closed task of the
epic. Each failing row becomes a fix issue that blocks this task.

### Verify

- **Goal:** all 5 rows, proved again with one committed tool.
- **Red:** `bun run goal:check` fails: "Script not found".
- **Green:** `bun run goal:check` prints `Goal rows pass: 5 of 5` and exits 0.
- **Stub check:** the test of the tool gives it a manifest whose command prints nothing and expects
  `Goal rows pass: 0 of 1` and exit code 1; a tool that always reports a pass fails that test.
- **Ratchet:** none (new behaviour).

## S7 - Agent acceptance through the real route

Files: `packages/extension-chrome/e2e/custom-server.live.spec.ts` (new; follows
`docs/testing/e2e-live.md` and the live-e2e purity rule), the evidence log.

Steps: with `bun run server:tunnel` running, the live spec seeds the custom provider with
`LOOKUP_PUBLIC_URL` and the access token of the environment at run time, runs select → Define on a
fixture page, and asserts structure only: the card leaves the loading state, shows a headword and
a non-empty definition, and shows no error state. The spec skips with a warning when the two
values are not in the environment (CI). Then the agent reads the server log of the run and
confirms that no line holds the looked-up word. Each defect against a goal row becomes an issue
that blocks this task. The final report starts with the table of the 5 goal rows.

### Verify

- **Goal:** the acceptance bar — extension → tunnel → lookup server → Claude works, with zero open
  defects.
- **Red:** `cd packages/extension-chrome && bunx playwright test custom-server.live` fails: no such
  spec.
- **Green:** the same command prints `1 passed` on the owner's machine; `bun run goal:check` prints
  `Goal rows pass: 5 of 5`; `bun run lint` (live-e2e purity scanner) exits 0.
- **Stub check:** the spec uses no mock and no route interception, so a card can only show a
  definition when the whole route works; with the tunnel stopped the spec fails.
- **Ratchet:** none (new behaviour).
