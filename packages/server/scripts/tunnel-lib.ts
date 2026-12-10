// The tunnel runner (spec 3.4): it starts the lookup server and cloudflared, and stops both on a stop signal.
// The token goes to cloudflared only as TUNNEL_TOKEN in its environment, never in the argument list.
import { spawn, type ChildProcess } from 'node:child_process';

export interface Command {
  readonly bin: string;
  /** Arguments that come before the arguments that the runner adds (a stand-in script path, for a test). */
  readonly args: readonly string[];
}

export interface TunnelDeps {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly server: Command;
  readonly cloudflared: Command;
  readonly print: (line: string) => void;
  /** The stop signal: the CLI aborts it on SIGINT and SIGTERM. */
  readonly stop: AbortSignal;
  readonly upTimeoutMs?: number;
}

/** The variables that only one of the two processes needs. Each process gets the others removed. */
const SECRET_NAMES = ['CLOUDFLARE_TUNNEL_TOKEN', 'TUNNEL_TOKEN'] as const;
const CLOUDFLARED_ONLY_REMOVED = ['LOOKUP_ACCESS_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN'] as const;

const without = (
  env: Readonly<Record<string, string | undefined>>,
  names: readonly string[],
): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(env).filter(([name]) => !names.includes(name)));

const REGISTERED = /Registered tunnel connection/;
const LISTENING = /server\.listening/;

function exited(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) resolve();
    else child.once('exit', () => resolve());
  });
}

/** Runs until the stop signal. Returns the exit code of the script. A line never holds the token or output of a child. */
export async function runTunnel(deps: TunnelDeps): Promise<number> {
  const token = deps.env['CLOUDFLARE_TUNNEL_TOKEN'] ?? '';
  if (token === '') {
    deps.print('TUNNEL FAIL give CLOUDFLARE_TUNNEL_TOKEN');
    return 1;
  }

  const server = spawn(deps.server.bin, [...deps.server.args], {
    env: without(deps.env, SECRET_NAMES),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const cloudflared = spawn(
    deps.cloudflared.bin,
    [...deps.cloudflared.args, 'tunnel', '--no-autoupdate', 'run'],
    {
      env: {
        ...without(deps.env, [...SECRET_NAMES, ...CLOUDFLARED_ONLY_REMOVED]),
        TUNNEL_TOKEN: token,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let serverReady = false;
  let tunnelReady = false;
  let settled = false;
  let failure: string | undefined;

  const watch = (child: ChildProcess, pattern: RegExp, mark: () => void): void => {
    // Output is read only to find the ready line. It is never printed.
    for (const stream of [child.stdout, child.stderr]) {
      stream?.on('data', (chunk: Buffer) => {
        if (pattern.test(chunk.toString())) mark();
      });
    }
  };

  const outcome = new Promise<'up' | 'failed' | 'stopped'>((resolveOutcome) => {
    const timer = setTimeout(() => {
      failure = 'not up in time';
      resolveOutcome('failed');
    }, deps.upTimeoutMs ?? 30_000);
    const resolve = (value: 'up' | 'failed' | 'stopped'): void => {
      clearTimeout(timer);
      resolveOutcome(value);
    };
    const check = (): void => {
      if (serverReady && tunnelReady) resolve('up');
    };
    watch(server, LISTENING, () => {
      serverReady = true;
      check();
    });
    watch(cloudflared, REGISTERED, () => {
      tunnelReady = true;
      check();
    });
    server.once('error', () => {
      failure = 'server did not start';
      resolve('failed');
    });
    cloudflared.once('error', () => {
      failure = 'cloudflared did not start';
      resolve('failed');
    });
    server.once('exit', () => {
      if (!settled) {
        failure = 'server exited';
        resolve('failed');
      }
    });
    cloudflared.once('exit', () => {
      if (!settled) {
        failure = 'cloudflared exited';
        resolve('failed');
      }
    });
    deps.stop.addEventListener('abort', () => resolve('stopped'), { once: true });
    if (deps.stop.aborted) resolve('stopped');
  });

  const first = await outcome;
  if (first === 'up') {
    deps.print('TUNNEL UP');
    await new Promise<void>((resolve) => {
      const done = (): void => resolve();
      deps.stop.addEventListener('abort', done, { once: true });
      server.once('exit', () => {
        if (!settled) failure = 'server exited';
        done();
      });
      cloudflared.once('exit', () => {
        if (!settled) failure = 'cloudflared exited';
        done();
      });
      if (deps.stop.aborted) done();
    });
  }
  settled = true;
  server.kill();
  cloudflared.kill();
  await Promise.all([exited(server), exited(cloudflared)]);
  if (failure !== undefined) {
    deps.print(`TUNNEL FAIL ${failure}`);
    return 1;
  }
  deps.print('TUNNEL DOWN');
  return 0;
}
