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

### S5 live Green (2026-12-11, owner's machine)

The owner put `CLOUDFLARE_TUNNEL_TOKEN` and `LOOKUP_PUBLIC_URL` in `packages/server/.env`. The
coordinator ran the live Green on `master`. No output line holds the hostname or a token.

First attempts (Red of the live part): with the token of another tunnel, `bun run server:tunnel`
printed `TUNNEL UP`, but `bun run server:check --url-from LOOKUP_PUBLIC_URL` printed
`LOOKUP FAIL healthz: status 530`. The tunnel configuration that Cloudflare sent had no ingress
rule for the hostname. After the owner put in the token of the right tunnel, the configuration had
the rule "hostname of LOOKUP_PUBLIC_URL -> http://127.0.0.1:8787".

Green, `bun run server:tunnel`:

```
TUNNEL UP
```

Green, `bun run server:check --url-from LOOKUP_PUBLIC_URL`:

```
LOOKUP PASS healthz
LOOKUP PASS unauthorized 401
LOOKUP PASS stream deltas=48 chars=705
LOOKUP PASS done model=claude-sonnet-5-5
```

Stub check of the live part: with the server and cloudflared stopped, the same check printed
`LOOKUP FAIL healthz: status 530`; with cloudflared running and no server on port 8787, the public
`/healthz` returned status 502.

## S4

Task: #220, hidden custom server fields, manifests and documents. Goal rows 3 and 5 (e2e half). Ratchet: none (new behaviour).

Red (before building; the master build of the extension), `cd packages/extension-chrome && bunx playwright test e2e/custom-server.spec.ts`:

```text
  ok  case 1: no custom server control before the Konami code, and 3 providers in the select
  not ok  case 2 ... waiting for locator('settings-form').getByLabel('Server URL')
  not ok  case 3 ... waiting for locator('settings-form').getByLabel('Server URL')
  not ok  case 4 ... waiting for locator('settings-form').getByLabel('Server URL')
  3 failed, 1 passed
```

Case 1 passes on master on purpose: it locks the hidden state, so a form that always shows the fields fails it.

Green (after building, `bun run build:chrome:e2e`):

```text
  ok  case 1 (3.8s)  ok  case 2 (7.6s)  ok  case 3 (5.0s)  ok  case 4 (6.5s)
$ bunx playwright test (full suite, one run, 37.7 min): 223 passed, 12 skipped, 2 failed
  cooldown.spec.ts: passed on re-run (timing, machine busy)
  error-reporting.spec.ts: needs a dist built with GA4_MEASUREMENT_ID and GA4_API_SECRET (as CI does); passed on re-run with both set
```

Unit: app 1282 tests passed, coverage 97.2 % statements (floor 90 %); extension-chrome 68, extension-safari 23, server 77 passed. `bun run lint`, `format:check`, `typecheck`, `knip`: exit 0.

Stub check: a chrome manifest without `https: http://localhost:* http://127.0.0.1:*` in `connect-src` fails case 2 (card shows "Network failed. Check connection and retry."). The other stubs of the plan fail by construction: the fixture server is the only source of the card text, the form unit tests fail a form that always shows the fields, and the backup and error-report unit tests fail a copy of every field.

Decisions:

- The two fields are built when the Konami code unlocks the panel, so before it the DOM holds no text "Server URL" or "Custom server". The saved values live in the form state and go back unchanged on Save.
- The fixture server runs the real `createApp` on port 0 behind a small Node `http` adapter, because the hono packages are not hoisted to the extension package.
- `activeProviderFor` (domain) is the `getProvider` rule of both service workers. `hasKeyFor` uses it too, so a server-only setup counts as configured.
- The error report masks every web address and bearer value in its message fields.
- C3 step skipped: the `c3` CLI is not installed here (follow-up #225).

## S6

Task: #222, goal manifest and goal check. Goal rows 1 to 5. Ratchet: none (new behaviour).

Red (before building), `bun run goal:check`:

```text
error: Script not found "goal:check"
```

Green, `bun run goal:check` (the lookup server and the tunnel ran; Playwright Chromium installed with `bunx playwright install chromium`):

```text
PASS 1
PASS 2
PASS 3
PASS 4
PASS 5
Goal rows pass: 5 of 5
```

Exit code 0. The first run printed `Goal rows pass: 1 of 5`: bun prefixes each line of `bun run --filter` with the package name, so the anchors of rows 1 and 4 now allow the prefix `@ai-dict/server check: `. Rows 3 and 5 failed on the first run because the Playwright browser of this machine was missing.

Stub check: `scripts/goal-check.test.ts` gives the tool a manifest whose command prints nothing and expects `Goal rows pass: 0 of 1` and exit code 1. A tool that always reports a pass fails that test. A check with no `expect` pattern also fails, and the tool exits with 2 without a manifest argument.

Decisions:

- The manifest `opened` record is 0 of 5: before this task no tool proved any row (the Red above).
- The tool prints `Goal rows pass: N of M` (plan) and the `loop-goals:` line (epic loop).
- The manifest holds no hostname and no token. Row 4 uses `--url-from LOOKUP_PUBLIC_URL`.

## F233

Task: #233, fix(e2e): c2 double-click test depends on a race between two clicks. Goal row: the acceptance bar (every goal row's oracle passes on master). Ratchet: none (new behaviour).

Red (before building), `cd packages/extension-chrome && bunx playwright test e2e/c2-verified-activation.spec.ts:80 --repeat-each=30`:

```text
8 failed
22 passed (7.4m)
```

Green, the same command after the fix:

```text
30 passed (2.9m)
```

Stub check: with the second click removed (`[1, 2]` changed to `[1]`), the test fails with `Expected: 2  Received: 1`.

Decisions:

- Both clicks run in one `evaluate` task, so the page cannot swap `onboarding-view` for `settings-form` between them. The assertion `calls.count === 1` is unchanged, with no retry and no longer timeout.
- The first click disables the button at once, so the browser dispatches no event for the second click. The test counts the `click()` calls it issued (2) instead of click events.

## F235

Task: #235, fix(server): Ctrl+C does not stop server:tunnel on Windows. Goal row: row 4 and the acceptance bar. Ratchet: none (new behaviour).

Red (before building): a launcher in its own console starts `bun run <script>` with PORT=8799 and a compiled stand-in of cloudflared, waits for the ready line, sends Ctrl+C (GenerateConsoleCtrlEvent), waits 6 s, then lists the processes of the tree that are alive and what listens on 8799.

```text
server:tunnel (bun run --filter @ai-dict/server tunnel): leftOver 9 of 9 (server bun, cf.exe, wrappers), listening 1, no TUNNEL DOWN
server:start  (bun run --filter @ai-dict/server start):  leftOver 7 of 7 (server bun, wrappers),   listening 1
```

Green, the same launcher after the fix (`bun --cwd packages/server scripts/tunnel.ts` and `bun --cwd packages/server src/main.ts`):

```text
server:tunnel: output "TUNNEL UP / TUNNEL DOWN", server and cf.exe gone, leftOver 2 (the bun run wrapper bun + cmd), listening 0
server:start:  server gone, leftOver 2 (the bun run wrapper bun + cmd), listening 0
```

Control: a trivial script with its own SIGINT handler, run as `bun run zz`, also leaves the same 2 wrapper processes. So the 2 wrappers come from `bun run` in this test console, not from the repository. A first variant, `bun run --cwd packages/server tunnel`, left 4 wrappers; it was not chosen.

Stub check: with the root scripts as they were (the empty change), the launcher prints the Red output above, and `root-scripts.test.ts` fails on `--filter`.

Decisions:

- `bun --cwd packages/server <file>` loads `packages/server/.env` (probe: PROBE yes packages/server), so the settings still load as before.
- `server:check` keeps `--filter`: it ends by itself and holds no server.

## S7

Task: #223, agent acceptance through the real route. Goal row: the acceptance bar (extension to tunnel to lookup server to Claude, zero open defects). Ratchet: none (new behaviour).

Red (before building), `cd packages/extension-chrome && bunx playwright test custom-server.live`:

```text
Error: No tests found.
```

Green, the same command with LOOKUP_PUBLIC_URL and LOOKUP_ACCESS_TOKEN set in the environment (the coordinator's `bun run server:tunnel` was up):

```text
  ✓  1 e2e\custom-server.live.spec.ts:40:3 › custom server through the tunnel (live Claude) › select -> Define -> card shows a definition from the real route (10.2s)

  1 passed (12.7s)
```

Other Green commands: `bun run goal:check` printed `Goal rows pass: 5 of 5`. `bun run lint` printed `all 7 hard-rule scanner(s) passed` (live-e2e purity included). `epic.mjs check <n> --dry-run` printed PASS for #212, #217, #218, #219, #220, #221 and #222.

Stub check: a wrong route fails the spec. With the URL set to a closed local port the spec failed (`.err` or `.loadrow` expected 0, received 1). With a wrong access token the spec failed the same way. The tunnel was not stopped, because the coordinator owns it. Without the two variables the spec prints `1 skipped` and a warning annotation (CI). The spec has no mock and no route interception on the lookup route.

Server log: the coordinator named no log file of the run. The rule "no line holds the looked-up word" is confirmed from the unit tests of the log (`packages/server/test/app.test.ts`, the two cases that call the real app with a counting fake of `query()` and compare each log line), not from the log of this run.

Stop path of `bun run server:tunnel` on Windows (PORT=8799, a compiled stand-in of cloudflared, dummy tokens, a launcher in its own console):

- Ctrl+C with `bun run --filter @ai-dict/server tunnel`: nothing stops. The server and the stand-in stay, and 8799 stays open. Run twice. Filed as #235.
- Ctrl+C with `bun run --cwd packages/server tunnel` and with `bun scripts/tunnel.ts`: `TUNNEL DOWN`, 8799 closed, no server or cloudflared left.
- Ending the top process (taskkill /F of its pid): no child left and 8799 closed, in the `--filter` and the direct case.

Decisions:

- The spec reads the two values from the environment and closes the options page before the lookup, so a failure screenshot of the options page cannot show them.
- The spec does not reuse `readLiveOutcome`: its verdict strings and its provider badge check are for Gemini. The spec asserts the loading row is gone, no `data-streaming`, no `.err`, the headword, and a non-empty `.lookup-answer`.
- Defect #235 (Ctrl+C does not stop `server:tunnel` on Windows) is fixed by PR #237.
- Server log of a live lookup (coordinator, 2026-12-11): a lookup server on port 8798 answered one real lookup for a probe word with a probe sentence, page URL and title (status 200, 8 deltas, done). Its log had 2 lines. No line held the word, the sentence, the URL, the title or the access token. The lookup.done line held: outcome, model, durationMs, deltas, chars, costUsd.

### S7 record (coordinator, 2026-12-11)

PR #236 holds the work of S7 and is merged, with the line "Closes #223" in its body, but GitHub
did not link it to issue #223 (`closingIssuesReferences` was empty after the merge). The pull
request of this section closes #223 so that the epic check can find a closing PR. On the head of
`master` after PR #236 and PR #237, with the lookup server and the tunnel running,
`bun run goal:check` printed:

```
PASS 1
PASS 2
PASS 3
PASS 4
PASS 5
Goal rows pass: 5 of 5
```
