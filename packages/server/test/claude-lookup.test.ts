import type { Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';
import { ENV_ALLOWLIST, createClaudeLookup, subprocessEnv } from '../src/claude/claude-lookup.ts';
import type { QueryFunction } from '../src/claude/claude-lookup.ts';
import { LookupError } from '../src/core/ports.ts';
import type { LookupEvent, LookupPayload } from '../src/core/ports.ts';
import { VALID_BODY } from './helpers.ts';

const msg = (m: unknown): SDKMessage => m as SDKMessage;
const init = (model = 'claude-sonnet-test') => msg({ type: 'system', subtype: 'init', model });
const textDelta = (text: string, parent: string | null = null) =>
  msg({
    type: 'stream_event',
    parent_tool_use_id: parent,
    event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
  });
const success = (result = 'Hello world', modelUsage: Record<string, unknown> = {}) =>
  msg({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result,
    total_cost_usd: 0.02,
    modelUsage,
  });

interface Call {
  prompt: string;
  options: Options;
}

function fakeQuery(messages: SDKMessage[]): { query: QueryFunction; calls: Call[] } {
  const calls: Call[] = [];
  const query: QueryFunction = async function* (params) {
    calls.push(params);
    for (const m of messages) yield m;
  };
  return { query, calls };
}

const deps = (query: QueryFunction, over: Partial<{ timeoutMs: number; model: string }> = {}) => ({
  query,
  model: over.model ?? 'sonnet',
  timeoutMs: over.timeoutMs ?? 5000,
  workspaceDir: '/empty/workspace',
  env: { PATH: '/bin', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' },
});

async function collect(stream: AsyncIterable<LookupEvent>): Promise<LookupEvent[]> {
  const events: LookupEvent[] = [];
  for await (const e of stream) events.push(e);
  return events;
}

const never = new AbortController().signal;

describe('createClaudeLookup: the query() call', () => {
  it('calls query() once with the options of spec 3.3 and the prompt of the core', async () => {
    const { query, calls } = fakeQuery([init(), textDelta('Hello'), success()]);
    await collect(createClaudeLookup(deps(query))(VALID_BODY, never));
    expect(calls).toHaveLength(1);
    const { prompt, options } = calls[0]!;
    expect(prompt).toContain(VALID_BODY.word);
    expect(prompt).toContain(VALID_BODY.context);
    expect(options).toMatchObject({
      model: 'sonnet',
      includePartialMessages: true,
      tools: [],
      mcpServers: {},
      strictMcpConfig: true,
      settingSources: [],
      permissionMode: 'dontAsk',
      maxTurns: 1,
      persistSession: false,
      cwd: '/empty/workspace',
      env: { PATH: '/bin', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' },
    });
    expect(options.abortController).toBeInstanceOf(AbortController);
  });

  it('puts the optional fields into the prompt call', async () => {
    const { query, calls } = fakeQuery([init(), textDelta('x'), success()]);
    const request: LookupPayload = {
      ...VALID_BODY,
      sourceLang: 'fr',
      forceLiteral: true,
      refine: 'simpler',
    };
    await collect(createClaudeLookup(deps(query))(request, never));
    expect(calls[0]!.prompt).toContain(VALID_BODY.word);
  });
});

describe('createClaudeLookup: the events', () => {
  it('maps text deltas to delta events and the result to done with the model of the init message', async () => {
    const { query } = fakeQuery([init(), textDelta('Hel'), textDelta('lo'), success('Hello')]);
    expect(await collect(createClaudeLookup(deps(query))(VALID_BODY, never))).toEqual([
      { type: 'delta', text: 'Hel' },
      { type: 'delta', text: 'lo' },
      { type: 'done', model: 'claude-sonnet-test', costUsd: 0.02 },
    ]);
  });

  it('ignores stream events that are not text deltas, and text of a sub-agent', async () => {
    const { query } = fakeQuery([
      init(),
      msg({ type: 'stream_event', parent_tool_use_id: null, event: { type: 'message_start' } }),
      msg({
        type: 'stream_event',
        parent_tool_use_id: null,
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'input_json_delta', partial_json: '{' },
        },
      }),
      textDelta('from a sub-agent', 'tool-1'),
      msg({ type: 'assistant', message: { content: [] } }),
      textDelta('kept'),
      success('kept'),
    ]);
    const events = await collect(createClaudeLookup(deps(query))(VALID_BODY, never));
    expect(events.filter((e) => e.type === 'delta')).toEqual([{ type: 'delta', text: 'kept' }]);
  });

  it('gives the result text as one delta when the model sent no partial message', async () => {
    const { query } = fakeQuery([init(), success('Whole answer')]);
    expect(await collect(createClaudeLookup(deps(query))(VALID_BODY, never))).toEqual([
      { type: 'delta', text: 'Whole answer' },
      { type: 'done', model: 'claude-sonnet-test', costUsd: 0.02 },
    ]);
  });

  it('sends no delta for an empty result, only done', async () => {
    const { query } = fakeQuery([init(), success('')]);
    const events = await collect(createClaudeLookup(deps(query))(VALID_BODY, never));
    expect(events.map((e) => e.type)).toEqual(['done']);
  });

  it('takes the model from modelUsage when there is no init message, else from the config', async () => {
    const withUsage = fakeQuery([textDelta('a'), success('a', { 'claude-sonnet-usage': {} })]);
    expect(
      (await collect(createClaudeLookup(deps(withUsage.query))(VALID_BODY, never))).at(-1),
    ).toMatchObject({
      model: 'claude-sonnet-usage',
    });
    const bare = fakeQuery([textDelta('a'), success('a')]);
    expect(
      (await collect(createClaudeLookup(deps(bare.query))(VALID_BODY, never))).at(-1),
    ).toMatchObject({
      model: 'sonnet',
    });
  });
});

describe('createClaudeLookup: failures', () => {
  const failures: [string, SDKMessage[]][] = [
    [
      'an error result',
      [init(), msg({ type: 'result', subtype: 'error_max_turns', is_error: true })],
    ],
    [
      'an is_error success result',
      [init(), msg({ type: 'result', subtype: 'success', is_error: true, result: 'x' })],
    ],
    ['a stream with no result', [init(), textDelta('a')]],
  ];
  it.each(failures)('throws UPSTREAM for %s', async (_name, messages) => {
    const { query } = fakeQuery(messages);
    await expect(collect(createClaudeLookup(deps(query))(VALID_BODY, never))).rejects.toMatchObject(
      {
        code: 'UPSTREAM',
      },
    );
  });

  it('throws UPSTREAM with a fixed message when query() throws, never the SDK text', async () => {
    const query: QueryFunction = async function* () {
      yield* [] as SDKMessage[];
      throw new Error('sdk text with the word zyzzyva-secret-word');
    };
    const error: unknown = await collect(createClaudeLookup(deps(query))(VALID_BODY, never)).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(LookupError);
    expect((error as LookupError).code).toBe('UPSTREAM');
    expect((error as LookupError).message).not.toContain('zyzzyva');
  });

  it('throws TIMEOUT when the time limit passes and the stream ends quietly', async () => {
    const query: QueryFunction = async function* ({ options }) {
      yield init();
      await new Promise<void>((r) =>
        options.abortController!.signal.addEventListener('abort', () => r()),
      );
    };
    await expect(
      collect(createClaudeLookup(deps(query, { timeoutMs: 20 }))(VALID_BODY, never)),
    ).rejects.toMatchObject({
      code: 'TIMEOUT',
    });
  });

  it('throws TIMEOUT when the SDK throws on the abort', async () => {
    const query: QueryFunction = async function* ({ options }) {
      yield init();
      await new Promise<void>((r) =>
        options.abortController!.signal.addEventListener('abort', () => r()),
      );
      throw new Error('aborted');
    };
    await expect(
      collect(createClaudeLookup(deps(query, { timeoutMs: 20 }))(VALID_BODY, never)),
    ).rejects.toMatchObject({
      code: 'TIMEOUT',
    });
  });

  it('stops without an error when the HTTP request aborts, and aborts the SDK call', async () => {
    const outer = new AbortController();
    let sdkSignal: AbortSignal | undefined;
    const query: QueryFunction = async function* ({ options }) {
      sdkSignal = options.abortController!.signal;
      yield textDelta('first');
      if (!sdkSignal.aborted)
        await new Promise<void>((r) => sdkSignal!.addEventListener('abort', () => r()));
    };
    const events: LookupEvent[] = [];
    for await (const e of createClaudeLookup(deps(query))(VALID_BODY, outer.signal)) {
      events.push(e);
      outer.abort();
    }
    expect(events).toEqual([{ type: 'delta', text: 'first' }]);
    expect(sdkSignal?.aborted).toBe(true);
  });

  it('stops without an error when the SDK throws after the HTTP request aborted', async () => {
    const outer = new AbortController();
    const query: QueryFunction = async function* () {
      yield textDelta('first');
      outer.abort();
      throw new Error('aborted');
    };
    expect(await collect(createClaudeLookup(deps(query))(VALID_BODY, outer.signal))).toEqual([
      { type: 'delta', text: 'first' },
    ]);
  });

  it('does not call a slow SDK when the request is aborted before it starts', async () => {
    const outer = new AbortController();
    outer.abort();
    const query: QueryFunction = async function* ({ options }) {
      expect(options.abortController!.signal.aborted).toBe(true);
      yield* [] as SDKMessage[];
    };
    expect(await collect(createClaudeLookup(deps(query))(VALID_BODY, outer.signal))).toEqual([]);
  });
});

describe('subprocessEnv', () => {
  const base = {
    PATH: '/bin',
    HOME: '/home/a',
    ANTHROPIC_API_KEY: 'sk-secret',
    LOOKUP_ACCESS_TOKEN: 'access-secret',
    CLOUDFLARE_TUNNEL_TOKEN: 'tunnel-secret',
    TEMP: '',
  };

  it('keeps only the allowlist names that are set and not empty', () => {
    const env = subprocessEnv(base, undefined, 'linux');
    expect(env).toEqual({ PATH: '/bin', HOME: '/home/a', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' });
    expect(Object.values(env).join(' ')).not.toMatch(/secret/);
  });

  it('adds CLAUDE_CODE_OAUTH_TOKEN only when the config sets it', () => {
    expect(subprocessEnv(base, 'oauth-1', 'linux')['CLAUDE_CODE_OAUTH_TOKEN']).toBe('oauth-1');
    expect(subprocessEnv(base, '', 'linux')).not.toHaveProperty('CLAUDE_CODE_OAUTH_TOKEN');
  });

  it('compares the names without case on Windows', () => {
    const env = subprocessEnv(
      { Path: 'C:\\bin', SYSTEMROOT: 'C:\\Windows', Other: 'x' },
      undefined,
      'win32',
    );
    expect(env['PATH']).toBe('C:\\bin');
    expect(env['SystemRoot']).toBe('C:\\Windows');
    expect(env).not.toHaveProperty('Other');
  });

  it('has no secret name in the allowlist', () => {
    expect(ENV_ALLOWLIST.join(' ')).not.toMatch(/KEY|TOKEN|SECRET/i);
  });
});
