import { z } from 'zod';

/** The host is fixed: the lookup server listens on 127.0.0.1 only. The tunnel connects to that port (spec 3.4). */
export const LISTEN_HOST = '127.0.0.1';

const ConfigSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  LOOKUP_ACCESS_TOKEN: z.string().min(32),
  MAX_CONCURRENT_LOOKUPS: z.coerce.number().int().min(1).default(2),
  CLAUDE_MODEL: z.string().min(1).default('sonnet'),
  CLAUDE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60000),
  CLAUDE_CODE_OAUTH_TOKEN: z.string().optional(),
});

export interface Config {
  readonly port: number;
  readonly accessToken: string;
  readonly maxConcurrent: number;
  readonly model: string;
  readonly timeoutMs: number;
  readonly oauthToken: string | undefined;
}

/** The environment is wrong. The message names the variables and never holds a value. */
export class ConfigError extends Error {
  constructor(problems: readonly string[]) {
    super(`Invalid configuration: ${problems.join('; ')}`);
    this.name = 'ConfigError';
  }
}

export function loadConfig(env: Readonly<Record<string, string | undefined>>): Config {
  // An empty value counts as not set, as in a .env file with "NAME=".
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const parsed = ConfigSchema.safeParse(cleaned);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  }
  const v = parsed.data;
  return {
    port: v.PORT,
    accessToken: v.LOOKUP_ACCESS_TOKEN,
    maxConcurrent: v.MAX_CONCURRENT_LOOKUPS,
    model: v.CLAUDE_MODEL,
    timeoutMs: v.CLAUDE_TIMEOUT_MS,
    oauthToken: v.CLAUDE_CODE_OAUTH_TOKEN,
  };
}
