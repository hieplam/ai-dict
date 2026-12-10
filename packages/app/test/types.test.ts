import { describe, it, expect } from 'vitest';
import {
  hasKeyFor,
  normalizeTheme,
  PROVIDERS,
  KEY_PROVIDERS,
  configuredProvidersFor,
  activeProviderFor,
} from '../src';
import type { Settings, PublicSettings, Theme } from '../src';

describe('Settings public shape (FIX 1 — contract lock)', () => {
  it('Settings is importable from @ai-dict/app and has the full shape', () => {
    // Constructs a value matching the full Settings interface to lock the shape.
    const s: Settings = {
      targetLang: 'vi',
      outputFormat: '{word}',
      promptEnvelope: '',
      hasKey: true,
      configuredProviders: ['gemini'],
      highlightSavedWords: true,
      apiKey: 'AIzaFake',
      cacheEnabled: true,
      saveHistory: false,
      theme: 'sepia',
      provider: 'gemini',
      openaiApiKey: '',
      anthropicApiKey: '',
      customServerUrl: '',
      customServerToken: '',
    };
    expect(s.targetLang).toBe('vi');
    expect(s.outputFormat).toBe('{word}');
    expect(s.hasKey).toBe(true);
    expect(s.apiKey).toBe('AIzaFake');
    expect(s.cacheEnabled).toBe(true);
    expect(s.saveHistory).toBe(false);
    expect(s.provider).toBe('gemini');
    expect(s.openaiApiKey).toBe('');
  });

  it('[type-level] apiKey is NOT a key of PublicSettings', () => {
    // PublicSettings must not expose apiKey — enforced at the type level.
    type HasApiKey = 'apiKey' extends keyof PublicSettings ? true : false;
    const _assert: HasApiKey = false as const;
    void _assert; // value-level assertion: false satisfies HasApiKey only if apiKey is not a key
    expect(true).toBe(true); // runtime marker so the test registers
  });

  it('[type-level] openaiApiKey is NOT a key of PublicSettings (S1 holds for both secrets)', () => {
    type HasOpenAIKey = 'openaiApiKey' extends keyof PublicSettings ? true : false;
    const _assert: HasOpenAIKey = false as const;
    void _assert;
    expect(true).toBe(true);
  });
});

describe('hasKeyFor — hasKey derives from the selected provider', () => {
  it('gemini selected → only the Gemini key counts', () => {
    expect(hasKeyFor({ provider: 'gemini', apiKey: 'AIza', openaiApiKey: '' })).toBe(true);
    expect(hasKeyFor({ provider: 'gemini', apiKey: '', openaiApiKey: 'sk-x' })).toBe(false);
  });

  it('openai selected → only the OpenAI key counts', () => {
    expect(hasKeyFor({ provider: 'openai', apiKey: 'AIza', openaiApiKey: '' })).toBe(false);
    expect(hasKeyFor({ provider: 'openai', apiKey: '', openaiApiKey: 'sk-x' })).toBe(true);
  });

  it('settings stored before the provider field existed read as Gemini', () => {
    expect(hasKeyFor({ apiKey: 'AIza' })).toBe(true);
    expect(hasKeyFor({})).toBe(false);
  });
});

describe('PROVIDERS + configuredProvidersFor', () => {
  it('KEY_PROVIDERS canonical order is gemini, openai, anthropic', () => {
    expect(KEY_PROVIDERS).toEqual(['gemini', 'openai', 'anthropic']);
  });

  it('configuredProvidersFor lists only providers with non-empty keys, canonical order', () => {
    expect(configuredProvidersFor({ apiKey: 'g', anthropicApiKey: 'a' })).toEqual([
      'gemini',
      'anthropic',
    ]);
    expect(configuredProvidersFor({ openaiApiKey: 'sk', anthropicApiKey: 'ant' })).toEqual([
      'openai',
      'anthropic',
    ]);
    expect(configuredProvidersFor({})).toEqual([]);
  });

  it('configuredProvidersFor counts envGeminiKey as configured Gemini', () => {
    expect(configuredProvidersFor({}, { envGeminiKey: true })).toEqual(['gemini']);
    expect(configuredProvidersFor({ anthropicApiKey: 'a' }, { envGeminiKey: true })).toEqual([
      'gemini',
      'anthropic',
    ]);
  });

  it('hasKeyFor uses anthropicApiKey when anthropic selected', () => {
    expect(hasKeyFor({ provider: 'anthropic', anthropicApiKey: 'sk-ant-x' })).toBe(true);
    expect(hasKeyFor({ provider: 'anthropic' })).toBe(false);
    expect(hasKeyFor({ provider: 'anthropic', anthropicApiKey: '' })).toBe(false);
  });
});

describe('normalizeTheme — coerce stored/unknown theme to a valid Paperlight theme', () => {
  it('passes each valid theme through unchanged', () => {
    for (const t of ['sepia', 'dark', 'contrast', 'system'] as const) {
      expect(normalizeTheme(t)).toBe<Theme>(t);
    }
  });

  it("maps the retired pre-Paperlight 'light' value to the 'sepia' default", () => {
    expect(normalizeTheme('light')).toBe<Theme>('sepia');
  });

  it("falls back to 'sepia' for missing or unrecognised values", () => {
    expect(normalizeTheme(undefined)).toBe<Theme>('sepia');
    expect(normalizeTheme(null)).toBe<Theme>('sepia');
    expect(normalizeTheme('midnight')).toBe<Theme>('sepia');
    expect(normalizeTheme(42)).toBe<Theme>('sepia');
  });
});

describe('custom provider (S3)', () => {
  it('PROVIDERS ends with custom', () => {
    expect(PROVIDERS).toEqual(['gemini', 'openai', 'anthropic', 'custom']);
  });

  it('custom is configured when URL and token are set', () => {
    expect(
      configuredProvidersFor({ customServerUrl: 'https://d.example.com', customServerToken: 't' }),
    ).toEqual(['custom']);
  });

  it('custom is not configured when the URL or the token is empty', () => {
    expect(configuredProvidersFor({ customServerUrl: 'https://d.example.com' })).toEqual([]);
    expect(configuredProvidersFor({ customServerToken: 't' })).toEqual([]);
    expect(configuredProvidersFor({ customServerUrl: '', customServerToken: 't' })).toEqual([]);
  });

  it('hasKeyFor reads URL and token when custom is selected', () => {
    expect(
      hasKeyFor({
        provider: 'custom',
        customServerUrl: 'https://d.example.com',
        customServerToken: 't',
      }),
    ).toBe(true);
    expect(hasKeyFor({ provider: 'custom', customServerUrl: 'https://d.example.com' })).toBe(false);
    expect(hasKeyFor({ provider: 'custom', apiKey: 'AIza' })).toBe(false);
  });
});

describe('activeProviderFor (S4)', () => {
  it('answers custom only when both the server URL and the access token are set', () => {
    expect(
      activeProviderFor({
        provider: 'openai',
        customServerUrl: 'https://dict.example.com',
        customServerToken: 't',
      }),
    ).toBe('custom');
    expect(
      activeProviderFor({ provider: 'openai', customServerUrl: 'https://dict.example.com' }),
    ).toBe('openai');
    expect(activeProviderFor({ provider: 'openai', customServerToken: 't' })).toBe('openai');
    expect(
      activeProviderFor({ provider: 'anthropic', customServerUrl: '', customServerToken: '' }),
    ).toBe('anthropic');
  });

  it('reads settings stored before the provider field existed as gemini', () => {
    expect(activeProviderFor({})).toBe('gemini');
  });
});
