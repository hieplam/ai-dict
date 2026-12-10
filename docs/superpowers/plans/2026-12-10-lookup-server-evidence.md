# Evidence log — lookup server and custom provider

Epic: #211. Plan: `docs/superpowers/plans/2026-12-10-lookup-server.md`. One `## <task id>` section for each task.

## S1

Goal row 1: `POST /lookup` on the owner's machine streams a definition from Claude Sonnet. Ratchet: none (new behaviour).

Red (master, before the build):

```text
$ bun run --filter @ai-dict/server test
error: No workspace packages matched the filter "@ai-dict/server"
$ bun run server:check
error: Script not found "server:check"
```

Green (live, real Claude login, server on 127.0.0.1:8787, run under Bun on Windows):

```text
$ bun run --filter @ai-dict/server check
LOOKUP PASS healthz
LOOKUP PASS stream deltas=46 chars=751
LOOKUP PASS done model=claude-sonnet-5-5
Exited with code 0
exit code: 0
```

Deltas before and after the stub: 46 (real) and 0 (stub, no SDK call).

Stub check (a lookup that yields only `done`, no SDK call):

```text
$ bun run --filter @ai-dict/server check
LOOKUP PASS healthz
LOOKUP FAIL stream: 0 deltas
Exited with code 1
error: script "server:check" exited with code 1
EXIT=1
```

The unit tests against the same stub: 15 failed, 5 passed (the fake-query test that counts 1 call with `model: 'sonnet'` fails).

Unit coverage: lines 100 %, statements 99.48 %, branches 95.23 %, functions 97.22 % (floor 90 %).

Decisions:

- `@ai-dict/app` has no subpath for its pure domain files, and its barrel imports web components that need `HTMLElement`. The task added `"./domain/*": "./src/domain/*.ts"` to `packages/app/package.json`, so the server imports `buildPrompt` without the UI.
- The SDK runs under Bun on Windows (spec 3.1 fallback to Node not needed).
- C3 CLI (`c3`) is not installed on this machine, so `.c3/` is not updated here (follow-up issue).

## S3

Task: #219, custom provider in the core and the service workers. Ratchet: none (new behaviour).

Red (before building), `bun run --filter @ai-dict/app test custom`: 2 test files failed to load
("Failed to resolve import ../../src/app/custom-lookup-client" and "../../src/domain/custom-server-url").
`bun run --filter @ai-dict/app test wire-schema`: 2 failed | 95 passed (97), including
"accepts provider custom on a lookup request".

Green (after building):

- `bun run --filter '*' test -- --coverage`: app 1274 passed (branches 90.47 %, floor 90), extension-safari 23 passed, extension-chrome 66 passed.
- `bun run typecheck`, `bun run lint`, `bun run format:check`, `bunx knip`, `bun run build:chrome`, `bun run build:safari`: exit 0.

Stub check:

- A `CustomLookupClient.lookup` that returns a fixed result: 19 of 19 tests of `custom-lookup-client.test.ts` fail.
- `configuredProvidersFor` without the custom branch: "custom is configured when URL and token are set" fails.
- A backup that copies every settings field: "a settings object that holds the server token gives a backup with no token and no URL" fails.

## S2

Task: #218, access token guard and request limits. Goal row 2. Ratchet: none (new behaviour).

Red (before building; the old app plus an `isAuthorized` that always allows), `bun run --filter @ai-dict/server test auth`:

```text
 × answers 401 for no Authorization header, and the lookup does not run
 × answers 401 for a wrong token, and the lookup does not run
 ... (AssertionError: expected 200 to be 401)
 × answers 429 with Retry-After for a third lookup while 2 run (expected 200 to be 429)
      Tests  9 failed | 6 passed (15)
```

Green (after building):

```text
server unit suite: 7 files, 77 tests passed. Coverage lines 100 %, statements 99.54 %, branches 95.72 %, functions 97.43 % (floor 90 %)
$ bun run server:check   (real Claude login, server on 127.0.0.1:8787, Bun on Windows)
LOOKUP PASS healthz
LOOKUP PASS unauthorized 401
LOOKUP PASS stream deltas=58 chars=866
LOOKUP PASS done model=claude-sonnet-5-5
EXIT=0
```

`bun run typecheck`, `bun run lint`, `bun run format:check`: exit 0.

Stub check:

- `isAuthorized` that always returns true: 8 of 15 auth tests fail (the six 401 cases, the 401-before-body case, the letter-case case).
- `isAuthorized` that always returns false: 7 of 15 fail, including "answers 200 and calls the lookup one time for the right token" (and the live line `stream` would fail with status 401).

Decisions:

- The access token check runs before the body is read, so a request with no token gets 401 also when its body is over the limit.
- The scheme `Bearer` is matched in any letter case (RFC 9110). Both sides are hashed with SHA-256 before `timingSafeEqual`, so the lengths are equal.
- The limit is the setting `MAX_CONCURRENT_LOOKUPS` (default 2, minimum 1). The slot is taken after the 400 and 413 checks and released one time when the stream ends, fails, or the client closes it.
- The tests of `config.test.ts` (default values) and `live-check.test.ts` (the line list) got the new field and the new line, because the behaviour they describe changed. No case was removed or loosened.

## S5

Task: #221, tunnel script and the check through the public hostname. Goal row 4. Ratchet: none (new behaviour).
Status: the stand-in part ran. The live part did not run: `packages/server/.env` holds `LOOKUP_ACCESS_TOKEN` only. It lacks `CLOUDFLARE_TUNNEL_TOKEN` and `LOOKUP_PUBLIC_URL`, which only the owner has.

Red (master, before the build):

```text
$ bun run server:tunnel
error: Script not found "server:tunnel"
EXIT=1
```

Green, stand-in part:

```text
$ bun run --filter @ai-dict/server test tunnel
 Test Files  1 passed (1)
      Tests  10 passed (10)
Exited with code 0
```

Whole server suite: 8 files, 87 tests passed. `bun run lint`, `bun run format:check` and the server typecheck pass.

Stub check (a `runTunnel` that prints `TUNNEL UP` and starts nothing): 7 of 10 tests fail, including the one that needs the recorded start of both processes.

Missing-value paths, run for real:

```text
$ bun run server:tunnel
TUNNEL FAIL give CLOUDFLARE_TUNNEL_TOKEN   (exit 1)
$ bun run server:check --url-from LOOKUP_PUBLIC_URL
LOOKUP FAIL setup: LOOKUP_PUBLIC_URL is not set   (exit 1)
```

Live Green (not run): with `bun run server:tunnel` printing `TUNNEL UP`, `bun run server:check --url-from LOOKUP_PUBLIC_URL` must print 4 `LOOKUP PASS` lines and exit 0.

Decisions:

- The runner is in `scripts/tunnel-lib.ts` (testable, with injected commands) and `scripts/tunnel.ts` (the CLI). The stand-ins are Node scripts in `test/stand-in/`, because Node cannot start a `.cmd` file without a shell on Windows.
- `TUNNEL UP` needs both signals: `server.listening` from the server and `Registered tunnel connection` from cloudflared.
- The script never prints output of a child process, because cloudflared output can hold the hostname.
