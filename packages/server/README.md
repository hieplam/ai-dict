# @ai-dict/server

The lookup server. It listens on 127.0.0.1 only, and streams a definition from Claude. The Cloudflare tunnel (cloudflared) makes it reachable by the public hostname.

## The `.env` file

1. Copy `.env.example` to `packages/server/.env`. Git ignores this file. Never commit it.
2. Set `LOOKUP_ACCESS_TOKEN`: at least 32 characters. `bun -e "console.log(crypto.randomUUID()+crypto.randomUUID())"` makes one.
3. Set `CLOUDFLARE_TUNNEL_TOKEN` and `LOOKUP_PUBLIC_URL`. The next section tells how.

## The Cloudflare tunnel

Do these steps one time.

1. Install cloudflared. On Windows, the installer puts `cloudflared.exe` in `C:\Program Files (x86)\cloudflared`.
2. Open the Cloudflare dashboard, then Zero Trust, then Networks, then Tunnels. Create a tunnel of the type "Cloudflared".
3. Copy the tunnel token that the dashboard shows. Write it as `CLOUDFLARE_TUNNEL_TOKEN` in `packages/server/.env`.
4. Add a public hostname to the tunnel. Set its service to `HTTP` and the URL `127.0.0.1:8787`.
5. Write the public hostname as `LOOKUP_PUBLIC_URL` in `packages/server/.env`, for example `https://lookup.example.com`.
6. If `cloudflared` is not in the PATH, set `CLOUDFLARED_BIN` to the full path of the executable.

## Run the tunnel

```text
bun run server:tunnel
```

The script starts the lookup server and cloudflared. It prints `TUNNEL UP` when both are ready. It prints `TUNNEL FAIL <reason>` and exits with code 1 when one of them fails. Stop it with Ctrl+C: it stops both processes. The root scripts `server:start` and `server:tunnel` use `bun --cwd packages/server`, not `bun run --filter`, because `--filter` runs the script in a pseudo console on Windows and Ctrl+C never reaches it.

The script gives the tunnel token to cloudflared only as the variable `TUNNEL_TOKEN`. The argument list of cloudflared holds no token, and the lookup server never gets the token.

## Check the lookup through the public hostname

With `bun run server:tunnel` running in one terminal, run in another terminal:

```text
bun run server:check --url-from LOOKUP_PUBLIC_URL
```

The flag `--url-from <NAME>` reads the base URL from the variable `<NAME>`. The check prints 4 `LOOKUP PASS` lines and exits 0. Without the flag, the check calls `LOOKUP_SERVER_URL` (default `http://127.0.0.1:8787`).
