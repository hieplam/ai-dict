// The ONLY file of the lookup server that imports the Claude Agent SDK (hard rule: scripts/hard-rule/check-dep-direction.mjs).
// One query() call for each lookup (spec 3.3). The options come from the adapter of the "excalibur" project:
// - tools [], mcpServers {}, strictMcpConfig, settingSources [], permissionMode "dontAsk", maxTurns 1: the model can
//   answer with text only, so the text of a web page cannot make it run a tool.
// - includePartialMessages: each text delta of the model becomes one `delta` event.
// - cwd: an empty folder. env: an allowlist of names, so no secret of this program reaches the subprocess.
// - abortController: the time limit, and the abort of the HTTP request.
import { query as sdkQuery } from '@anthropic-ai/claude-agent-sdk';
import type { Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { buildPrompt } from '@ai-dict/app/domain/prompt-template';
import { LookupError } from '../core/ports.ts';
import type { LookupEvent, LookupPayload, LookupStream } from '../core/ports.ts';

/** The query() function of the Agent SDK. A test gives a fake function. */
export type QueryFunction = (params: {
  prompt: string;
  options: Options;
}) => AsyncIterable<SDKMessage>;

/** The names that the subprocess gets from the environment, if they are set. No name of this list holds a secret. */
export const ENV_ALLOWLIST: readonly string[] = [
  'PATH',
  'HOME',
  'TMPDIR',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'HOMEDRIVE',
  'HOMEPATH',
  'SystemRoot',
  'SystemDrive',
  'windir',
  'ComSpec',
  'PATHEXT',
];

/**
 * The environment of the subprocess: each name of ENV_ALLOWLIST that `base` has, CLAUDE_CODE_OAUTH_TOKEN when the
 * config sets it, and CLAUDE_CODE_DISABLE_AUTO_MEMORY=1. On Windows the names of `base` are compared without case.
 */
export function subprocessEnv(
  base: Readonly<Record<string, string | undefined>>,
  oauthToken: string | undefined,
  platform: string = process.platform,
): Record<string, string> {
  const fold = (name: string): string => (platform === 'win32' ? name.toUpperCase() : name);
  const byName = new Map<string, string>();
  for (const [name, value] of Object.entries(base)) {
    if (value !== undefined) byName.set(fold(name), value);
  }
  const env: Record<string, string> = {};
  for (const name of ENV_ALLOWLIST) {
    const value = byName.get(fold(name));
    if (value !== undefined && value !== '') env[name] = value;
  }
  if (oauthToken !== undefined && oauthToken !== '') env['CLAUDE_CODE_OAUTH_TOKEN'] = oauthToken;
  env['CLAUDE_CODE_DISABLE_AUTO_MEMORY'] = '1';
  return env;
}

const SYSTEM_PROMPT =
  'You are a dictionary. Answer only in the format that the user message asks for. Write the answer and nothing else.';

export interface ClaudeLookupDeps {
  readonly query?: QueryFunction;
  readonly model: string;
  readonly timeoutMs: number;
  /** An empty folder. */
  readonly workspaceDir: string;
  readonly env: Readonly<Record<string, string>>;
}

export function createClaudeLookup(deps: ClaudeLookupDeps): LookupStream {
  const query = deps.query ?? (sdkQuery as QueryFunction);

  return async function* claudeLookup(
    request: LookupPayload,
    signal: AbortSignal,
  ): AsyncGenerator<LookupEvent> {
    const abortController = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, deps.timeoutMs);
    const onAbort = (): void => abortController.abort();
    if (signal.aborted) abortController.abort();
    else signal.addEventListener('abort', onAbort, { once: true });

    const prompt = buildPrompt(
      request.outputFormat,
      {
        word: request.word,
        context: request.context,
        target_lang: request.target,
        ...(request.sourceLang !== undefined ? { source_lang: request.sourceLang } : {}),
        url: request.url,
        title: request.title,
      },
      request.promptEnvelope,
      request.forceLiteral,
      request.refine,
    );
    const options: Options = {
      model: deps.model,
      systemPrompt: SYSTEM_PROMPT,
      includePartialMessages: true,
      tools: [],
      mcpServers: {},
      strictMcpConfig: true,
      settingSources: [],
      permissionMode: 'dontAsk',
      maxTurns: 1,
      persistSession: false,
      cwd: deps.workspaceDir,
      env: { ...deps.env },
      abortController,
    };

    let model: string | null = null;
    let emitted = false;
    let result: Extract<SDKMessage, { type: 'result' }> | null = null;
    try {
      for await (const message of query({ prompt, options })) {
        if (message.type === 'system' && message.subtype === 'init') {
          model = message.model;
        } else if (message.type === 'stream_event') {
          const event = message.event;
          if (
            message.parent_tool_use_id === null &&
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            emitted = true;
            yield { type: 'delta', text: event.delta.text };
          }
        } else if (message.type === 'result') {
          result = message;
        }
      }
    } catch {
      // The text of the error can hold the prompt. Only a fixed code leaves this function.
      if (timedOut) throw new LookupError('TIMEOUT');
      if (signal.aborted) return;
      throw new LookupError('UPSTREAM');
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
    }
    if (timedOut) throw new LookupError('TIMEOUT');
    if (signal.aborted) return;
    if (result === null || result.subtype !== 'success' || result.is_error)
      throw new LookupError('UPSTREAM');

    // A model that sent no partial message still gives its answer, as one delta.
    if (!emitted && result.result !== '') yield { type: 'delta', text: result.result };
    yield {
      type: 'done',
      model: model ?? Object.keys(result.modelUsage)[0] ?? deps.model,
      costUsd: result.total_cost_usd,
    };
  };
}
