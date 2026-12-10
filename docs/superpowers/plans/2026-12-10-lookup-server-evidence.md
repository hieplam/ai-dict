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
