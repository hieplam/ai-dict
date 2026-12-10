import {
  mapError,
  DEFAULT_OUTPUT_FORMAT,
  configuredProvidersFor,
  activeProviderFor,
  type Settings,
  GeminiLookupClient,
  OpenAILookupClient,
  AnthropicLookupClient,
  CustomLookupClient,
  createLookupClientSelector,
  buildRouter,
  WriteQueue,
  SUPPRESS,
  classifyInbound,
} from '@ai-dict/app';
import { SafariKvStore } from './adapters/safari-kv-store';
import { SafariStorageStore } from './adapters/safari-storage-store';

const DEFAULT_TARGET = 'vi';
async function readFullSettings(): Promise<Settings> {
  const { settings } = (await browser.storage.local.get('settings')) as { settings?: Settings };
  return (
    settings ?? {
      targetLang: DEFAULT_TARGET,
      outputFormat: DEFAULT_OUTPUT_FORMAT,
      promptEnvelope: '',
      hasKey: false,
      configuredProviders: [],
      highlightSavedWords: true,
      apiKey: '',
      cacheEnabled: true,
      saveHistory: true,
      theme: 'sepia',
      provider: 'gemini',
      openaiApiKey: '',
      anthropicApiKey: '',
      customServerUrl: '',
      customServerToken: '',
    }
  );
}

const router = buildRouter({
  client: createLookupClientSelector({
    clients: {
      gemini: new GeminiLookupClient({
        fetch: (u, i) => fetch(u, i),
        getApiKey: async () => (await readFullSettings()).apiKey,
      }),
      openai: new OpenAILookupClient({
        fetch: (u, i) => fetch(u, i),
        getApiKey: async () => (await readFullSettings()).openaiApiKey ?? '',
      }),
      anthropic: new AnthropicLookupClient({
        fetch: (u, i) => fetch(u, i),
        // S1: key read from storage here in SW only; never sent to the wire or content scripts.
        getApiKey: async () => (await readFullSettings()).anthropicApiKey ?? '',
      }),
      custom: new CustomLookupClient({
        fetch: (u, i) => fetch(u, i),
        // S1: the server URL and the access token are read from storage here in the SW only;
        // they never go to the wire or to a content script.
        getServerUrl: async () => (await readFullSettings()).customServerUrl ?? '',
        getToken: async () => (await readFullSettings()).customServerToken ?? '',
      }),
    },
    // Settings stored before the provider field existed have no `provider` → Gemini.
    getProvider: async () => activeProviderFor(await readFullSettings()),
    getConfiguredProviders: async () => configuredProvidersFor(await readFullSettings()),
  }),
  settings: new SafariStorageStore(browser.storage.local),
  kv: new SafariKvStore(browser.storage.local),
  readToggles: async () => {
    const s = await readFullSettings();
    return { cacheEnabled: s.cacheEnabled, saveHistory: s.saveHistory };
  },
  queue: new WriteQueue(),
  // A content script can't open the options page itself; it sends `open-options` and we do it
  // here — the reader's path from the in-page Settings actions to setup. Mirrors the Chrome sw.
  openOptions: () => browser.runtime.openOptionsPage(),
});

// Uses the sendResponse + return true idiom (the WebExtensions runtime.onMessage contract Safari implements).
// SUPPRESS leaves channel open, never replies — return true keeps it open without calling sendResponse.
// The cast is required because @types/webextension-polyfill's OnMessageListenerCallback only allows
// literal `true` as return type, but the WebExtensions spec permits `false` to synchronously close
// the channel (ignore path). The runtime behavior is correct; the types are overly strict here.
type OnMsgListener = (
  msg: unknown,
  sender: { id?: string },
  sendResponse: (r: unknown) => void,
) => boolean;
(browser.runtime.onMessage.addListener as (fn: OnMsgListener) => void)(
  (msg, sender, sendResponse) => {
    const decision = classifyInbound(msg, sender.id, browser.runtime.id);
    if (decision.action === 'ignore') return false;
    if (decision.action === 'reject') {
      sendResponse(decision.reply);
      return true;
    }
    router(decision.msg)
      .then((reply) => {
        if (reply !== SUPPRESS) sendResponse(reply);
      })
      .catch((e: unknown) =>
        sendResponse({
          ok: false,
          type: decision.msg.type,
          error: mapError({ kind: 'thrown', error: e }),
        }),
      );
    return true; // async sendResponse → keep channel open (SUPPRESS leaves it open, never replies)
  },
);
