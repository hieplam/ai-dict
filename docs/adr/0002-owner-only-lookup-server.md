# ADR 0002 — Owner-only lookup server and a custom provider

- **Status:** Accepted — owner ruling, 2026-12-10
- **Deciders:** owner (Hiep Lam)
- **Supersedes / superseded by:** narrows ADR 0001; does not supersede it. Epic: #211.

## Context

ADR 0001 blocked a hosted lookup server, because a server on the owner's Claude subscription must
not answer the lookups of other people. ADR 0001 also states where the line is: "whose requests
run on the credentials". The subscriber's own use is permitted.

On 2026-12-10 the owner stated: "only me, this extension have no one to use only me for half year
since it publish to chrome." The owner wants to test a server-backed lookup on their own machine,
reached through a Cloudflare tunnel, in the same shape as the owner's `excalibur` bot (an
owner-only bot that answers through `query()` of the Claude Agent SDK on the owner's Claude login).

## Decision

1. **A lookup server is added as `packages/server`, for the owner alone.** It answers through
   `query()` of the Claude Agent SDK (default model `sonnet`) on the owner's own Claude login. It
   gives no API key to the SDK.
2. **Every request needs an access token** (a secret that the owner creates). The lookup server
   refuses a request without it, so a person who finds the tunnel hostname gets no lookup on the
   owner's credentials. The owner does not give the access token to another person.
3. **The extension gets a custom provider, in the store build too, hidden in Developer mode.** The
   Developer panel of the options page, which only the Konami code reveals, gets two fields: the
   server URL and the access token. The extension ships no server name or address, and the
   options page shows nothing of the feature before the code. For a store user nothing changes.
4. **The public route is a Cloudflare tunnel** that `cloudflared` opens from the owner's machine
   with a tunnel token. The tunnel token, the hostname and the access token stay out of the
   repository (the repository is public).

## What stays blocked

ADR 0001 stays in force for a server that answers other people on the owner's subscription: no
hosted mode as the default, no sign-in, no shared access token, no deployment for other users.
Giving the access token to a second person turns this server into the case that ADR 0001 blocks.
The resume conditions of ADR 0001 (a pay-as-you-go key, or a policy change) are unchanged.

## Consequences

- `docs/ROADMAP.md` §3 rule 1 ("100% local") and `PRIVACY.md` get one exception each, in words:
  with the custom provider, the lookup goes to the server URL that the user entered, and to no
  server of the maintainer by default.
- The manifest's `connect-src` list must allow a URL that the user enters at run time. It gains
  `https:` and the two local addresses `http://localhost:*` and `http://127.0.0.1:*`. A build-time
  hostname was rejected, because it puts the server address into the published package. This is
  wider than the three provider hosts of today. `script-src 'self'` is unchanged, so the wider
  list lets extension pages connect to more hosts but run no remote code.
- The access token is a secret of the same class as an API key: `rule-api-key-isolation` (S1)
  covers it. It lives only in the service worker and the options page.
- The lookup server keeps no lookup text: a log line holds counts, times and an outcome only.
- Not verified: the current wording of Anthropic's credential policy was not read again for this
  ADR. The decision rests on the reading recorded in ADR 0001.
