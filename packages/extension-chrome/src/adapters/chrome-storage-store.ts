import {
  DEFAULT_OUTPUT_FORMAT,
  hasKeyFor,
  normalizeTheme,
  configuredProvidersFor,
  resolvePromptEnvelope,
  type SettingsStore,
  type PublicSettings,
  type Settings,
} from '@ai-dict/app';
import type { StorageAreaLike } from './chrome-kv-store';

const DEFAULT_TARGET = 'vi';
function defaults(): Settings {
  return {
    targetLang: DEFAULT_TARGET,
    outputFormat: DEFAULT_OUTPUT_FORMAT,
    promptEnvelope: '',
    hasKey: false,
    configuredProviders: [],
    glossMode: false,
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
  };
}

export class ChromeStorageStore implements SettingsStore {
  // envGeminiKey: a build-time Gemini key (Chrome env define) makes Gemini configured
  // even with no stored key — so hasKey and configuredProviders reflect the baked-in key.
  constructor(
    private readonly area: StorageAreaLike,
    private readonly envGeminiKey = false,
  ) {}

  private async read(): Promise<Settings | undefined> {
    const { settings } = (await this.area.get('settings')) as { settings?: Settings };
    return settings;
  }

  async get(): Promise<PublicSettings> {
    const s = await this.read();
    return {
      targetLang: s?.targetLang ?? DEFAULT_TARGET,
      outputFormat: s?.outputFormat ?? DEFAULT_OUTPUT_FORMAT,
      // Read-time legacy resolution: a stored custom `promptTemplate` (pre-#63) becomes the
      // envelope override; a shipped default or absent value → '' (built-in). No write migration.
      // (A legacy stored object still carries `promptTemplate` at runtime even though `Settings`
      // no longer declares it — `resolvePromptEnvelope` reads it structurally.)
      promptEnvelope: resolvePromptEnvelope(s ?? {}),
      hasKey: hasKeyFor(s ?? {}) || this.envGeminiKey,
      // Coerce: settings stored before the theme setting existed have no `theme`, and
      // pre-Paperlight settings hold the legacy 'light' value → both normalise to 'sepia'.
      theme: normalizeTheme(s?.theme),
      configuredProviders: configuredProvidersFor(s ?? {}, { envGeminiKey: this.envGeminiKey }),
      // A5: legacy/unset stored settings lack the key — default false (opt-in; see PublicSettings' doc comment).
      glossMode: s?.glossMode ?? false,
      // B3: legacy stored settings lack the key — default true (see PublicSettings' doc comment).
      highlightSavedWords: s?.highlightSavedWords ?? true,
      // A14: never emit an explicit `false` — omit the key entirely when unset so every existing
      // exact `toEqual({...})` assertion in this file's other tests keeps passing unmodified.
      ...(s?.doubleClickLookup ? { doubleClickLookup: true } : {}),
    };
  }

  async set(patch: Partial<Pick<PublicSettings, 'targetLang' | 'outputFormat'>>): Promise<void> {
    const base = (await this.read()) ?? defaults();
    await this.area.set({ settings: { ...base, ...patch } });
  }
}
