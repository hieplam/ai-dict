import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.ts';

const token = 't'.repeat(48);

describe('loadConfig', () => {
  it('applies the defaults', () => {
    expect(loadConfig({ LOOKUP_ACCESS_TOKEN: token })).toEqual({
      port: 8787,
      accessToken: token,
      maxConcurrent: 2,
      model: 'sonnet',
      timeoutMs: 60000,
      oauthToken: undefined,
    });
  });

  it('reads every value, and treats an empty value as not set', () => {
    const config = loadConfig({
      LOOKUP_ACCESS_TOKEN: token,
      PORT: '9000',
      CLAUDE_MODEL: 'opus',
      CLAUDE_TIMEOUT_MS: '5000',
      CLAUDE_CODE_OAUTH_TOKEN: 'oauth',
    });
    expect(config).toMatchObject({
      port: 9000,
      model: 'opus',
      timeoutMs: 5000,
      oauthToken: 'oauth',
    });
    expect(
      loadConfig({ LOOKUP_ACCESS_TOKEN: token, PORT: '', CLAUDE_CODE_OAUTH_TOKEN: '' }),
    ).toMatchObject({
      port: 8787,
      oauthToken: undefined,
    });
  });

  it('refuses a missing access token', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
  });

  it('refuses an access token of fewer than 32 characters, and the message never holds the value', () => {
    const short = 'short-secret-value';
    try {
      loadConfig({ LOOKUP_ACCESS_TOKEN: short });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).message).toContain('LOOKUP_ACCESS_TOKEN');
      expect((error as ConfigError).message).not.toContain(short);
    }
  });

  it.each([{ PORT: 'abc' }, { PORT: '70000' }, { CLAUDE_TIMEOUT_MS: '10' }])(
    'refuses %o',
    (bad) => {
      expect(() => loadConfig({ LOOKUP_ACCESS_TOKEN: token, ...bad })).toThrow(ConfigError);
    },
  );

  it('reads MAX_CONCURRENT_LOOKUPS and refuses 0', () => {
    expect(
      loadConfig({ LOOKUP_ACCESS_TOKEN: token, MAX_CONCURRENT_LOOKUPS: '3' }).maxConcurrent,
    ).toBe(3);
    expect(() => loadConfig({ LOOKUP_ACCESS_TOKEN: token, MAX_CONCURRENT_LOOKUPS: '0' })).toThrow(
      ConfigError,
    );
  });
});
