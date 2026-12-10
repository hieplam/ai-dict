export interface AnchorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SelectionEvent {
  text: string;
  sentence: string;
  anchor: AnchorRect;
  url: string;
  title: string;
  /**
   * A2: true when this selection's start lands inside the currently-rendered lookup result's
   * definition body (`.lookup-answer`, stamped by `renderCardState` in `ui/lookup-card.ts`) — the
   * reader selected a word INSIDE an existing definition, not on the surrounding page.
   * `runLookupWorkflow` uses this to decide whether to push a new frame onto the recursive
   * lookup chain (this flag true) or start a fresh chain (flag absent/false). Computed only by
   * `DomSelectionSource`'s `defaultReader` (the one call site with real DOM access, per
   * rule-domain-purity); every other `SelectionEvent` producer (tests, fakes) simply omits it,
   * which reads as false.
   */
  insideResult?: boolean;
  /** A14: true when this selection came from a native double-click (MouseEvent.detail === 2)
   * on a non-guarded element, rather than a manual drag-select or the touchend path. Absent for
   * every other selection. */
  viaDoubleClick?: boolean;
  /**
   * A12: the raw `lang` attribute value captured at selection time (nearest-ancestor
   * `[lang]`, falling back to `document.documentElement.lang`) — see
   * app/dom-selection-source.ts's readPageLang. Unparsed; domain/source-lang.ts's
   * detectSourceLangCode does the recognition step. Absent when neither source declared one.
   */
  pageLang?: string;
}

/**
 * A3: the fixed v1 refine chip kinds — one-shot re-runs of a lookup asking for a different cut
 * of the same answer. B13 (wave 2) appended 'related' — the result of that refine, when the
 * word is currently saved, is what B13 persists onto the saved entry's current sense (see
 * domain/saved-words-policy.ts's savedWordSetRelated and this card's design spec §2.4/§2.5).
 */
export type RefineKind = 'simpler' | 'examples' | 'etymology' | 'usage' | 'related';

export interface LookupRequest {
  word: string;
  context: string;
  url: string;
  title: string;
  target: string;
  outputFormat: string;
  /** Full prompt envelope override (advanced, #62). `''` = use the built-in envelope. */
  promptEnvelope: string;
  /**
   * One-shot provider override from the card's manual picker. When set, the pool
   * tries this provider first (bypassing the stored default) and the router skips
   * the cache read so the picked provider actually answers. Declared
   * `Provider | undefined` for Zod/EOP alignment with the optional wire field.
   */
  provider?: Provider | undefined;
  /**
   * A8: one-shot request to define ONLY the literal, single selected word, bypassing idiom/
   * phrasal-verb detection (the card's "Show literal word" button). Re-runs the SAME selection
   * once; does not persist. The router skips the cache read for the same reason as `provider`
   * above — a hit would echo back the smart idiom-aware answer instead.
   */
  forceLiteral?: boolean | undefined;
  /**
   * A12: the source language of the word/sentence, as a bare BCP-47 primary subtag (e.g. 'fr'),
   * exactly like `target` already carries {target_lang} as a bare code. Set from
   * domain/source-lang.ts's detectSourceLangCode when recognized, or from a manual card
   * override; absent means "could not be determined" — buildPrompt then falls back to the
   * neutral AUTO_SOURCE_LANG_PHRASE instruction instead of assuming English.
   */
  sourceLang?: string | undefined;
  /**
   * A12: true only when `sourceLang` above came from a manual, one-shot card override (including
   * an explicit re-pick of "Auto-detect") rather than ordinary auto-detection. The router skips
   * the cache read when this is true — mirrors `provider`/`forceLiteral`'s existing skip-cache
   * reasoning (a cache hit would echo back an answer produced under the OLD source-language
   * assumption, silently ignoring the override).
   */
  sourceLangOverride?: boolean | undefined;
  /**
   * A3: one-shot request to answer with a specific refinement (simpler wording, more examples,
   * etymology, or usage guidance) instead of the default answer. Re-runs the SAME selection
   * once; does not persist. The router skips the cache read for the same reason as `provider`/
   * `forceLiteral` above — a hit would echo back the original (unrefined) answer.
   */
  refine?: RefineKind | undefined;
}

export interface LookupResult {
  markdown: string;
  word: string;
  target: string;
  /** Display-only metadata naming the model that produced the result (e.g. 'gemini-2.5-flash', 'gpt-4o-mini'). */
  model: string;
  fromCache: boolean;
  fetchedAt: number;
  /** The provider that produced this result. Stamped by each lookup client. */
  provider?: Provider | undefined;
  /**
   * Set by the fallback pool when a non-primary provider answered.
   * Stripped before cache/history writes — transient per-request annotation.
   * Declared `Provider | undefined` (not just `Provider`) for Zod/EOP alignment.
   */
  fallbackFrom?: Provider | undefined;
  /**
   * A8: the unit the model actually defined — its literal selection, or, when the selection is
   * part of an idiom/phrasal verb, the whole idiomatic unit. Stamped by the shared HTTP lookup
   * skeleton from the model's DEFINED_AS line (see domain/defined-as.ts). Absent when the model
   * didn't emit a recognisable line (legacy cached/history entries, a non-compliant model, or a
   * custom envelope override that omits the instruction) — never blocks rendering.
   */
  definedAs?: { term: string; isIdiom: boolean } | undefined;
  /**
   * B2: the model's direct {target_lang} translation of the word's meaning, extracted from the
   * TRANSLATION: "..." signal line (see domain/translation-line.ts's parseTranslation) —
   * decoupled from the user-customizable Card format so it survives regardless of how the reader
   * has edited the visible "Eng -> {target_lang}" section. Absent when the model didn't emit a
   * recognisable line (legacy cached/history entries, a non-compliant model, or a custom prompt
   * envelope override that omits {translation_instruction}) — never blocks rendering; saved-word
   * writers fall back to '' exactly as B1 already does. NOT part of the ratified SavedWordEntry
   * shape — this is display/result metadata on LookupResult only.
   */
  translation?: string | undefined;
  /**
   * B7: set by the router the instant this lookup's within-30-day history count for `word`
   * first reaches the repeat-offender threshold (3). Transient per-reply annotation, like
   * `fallbackFrom` — stripped before cache/history writes (never computed until after
   * `storableResult` is built in router.ts) so a stored/replayed entry never re-triggers the
   * nudge. Once stamped `true` for a word, `domain/nudge-policy.ts`'s `nudge:<word>` marker
   * guarantees every later reply for that word omits this field forever — "one nudge per word,
   * ever" (roadmap B7 scope fence).
   */
  nudge?: boolean | undefined;
  /**
   * B13: the model's RELATED words for this sense (synonyms/antonyms/family), extracted from
   * the RELATED: "..." signal line emitted per REFINE_INSTRUCTIONS.related (see
   * domain/related-line.ts's parseRelated) — present only on a result from a `'related'` refine
   * call. Transient result metadata, like `translation`; NOT itself the persisted field (that is
   * SavedWordSense.related, written by content.ts via the saved.setRelated wire message).
   */
  related?: string[] | undefined;
}

/**
 * AI provider answering lookups. 'gemini' is the default and the behavior
 * before the setting existed; each provider keeps its own API key.
 */
export type Provider = 'gemini' | 'openai' | 'anthropic' | 'custom';

/** Canonical display order — used by the pool and settings UI. */
export const PROVIDERS: readonly Provider[] = ['gemini', 'openai', 'anthropic', 'custom'];

/**
 * The providers that use one API key. The custom provider has a server URL and an access token
 * instead, so the one-key rows of the options page (the setup check) list only these. Task S4
 * adds the custom rows.
 */
export const KEY_PROVIDERS: readonly Provider[] = PROVIDERS.filter((p) => p !== 'custom');

/**
 * Derive which providers have an API key configured, in canonical order.
 * `opts.envGeminiKey` counts as a configured Gemini key (build-time injection).
 */
export function configuredProvidersFor(
  s: {
    apiKey?: string;
    openaiApiKey?: string;
    anthropicApiKey?: string;
    customServerUrl?: string;
    customServerToken?: string;
  },
  opts?: { envGeminiKey?: boolean },
): Provider[] {
  const out: Provider[] = [];
  if (opts?.envGeminiKey || s.apiKey) out.push('gemini');
  if (s.openaiApiKey) out.push('openai');
  if (s.anthropicApiKey) out.push('anthropic');
  if (s.customServerUrl && s.customServerToken) out.push('custom');
  return out;
}

/**
 * The provider that answers first. The stored `provider` is never `custom`: the custom server
 * answers first only when both the server URL and the access token are saved (spec 4.2).
 * Settings stored before the provider field existed read as Gemini.
 */
export function activeProviderFor(s: {
  provider?: Provider;
  customServerUrl?: string;
  customServerToken?: string;
}): Provider {
  if (s.customServerUrl && s.customServerToken) return 'custom';
  return s.provider ?? 'gemini';
}

export type LookupErrorCode =
  | 'NO_KEY'
  | 'INVALID_KEY'
  | 'RATE_LIMIT'
  | 'BILLING'
  | 'NETWORK'
  | 'PARSE'
  | 'UNKNOWN';

export interface LookupError {
  code: LookupErrorCode;
  message: string;
  retryable: boolean;
  retryAfterSec?: number;
  /**
   * Diagnostic-only fields carrying the provider's own failure signature, so opt-in
   * telemetry can distinguish e.g. a 503 UNAVAILABLE (overloaded) from a 500 INTERNAL.
   * Never shown in the UI (the card uses `message`). `vendorMessage` is secret-scrubbed
   * and length-capped at the mapper before it ever crosses the wire (rule-api-key-isolation).
   */
  httpStatus?: number;
  vendorStatus?: string;
  vendorMessage?: string;
}

export interface HistoryEntry {
  id: string;
  word: string;
  context: string;
  result: LookupResult;
  createdAt: number;
  /**
   * B10: the page the lookup happened on, carried straight from LookupRequest.url/.title at
   * write time (router.ts's handleLookup) — used to compute "top source sites" in the weekly
   * digest (domain/weekly-digest.ts). Absent on entries recorded before B10 shipped; the digest
   * excludes those from its site tally while still counting them toward the lookup total.
   */
  url?: string | undefined;
  title?: string | undefined;
}

/**
 * Colour theme for every UI surface (the "Paperlight" system). 'sepia' is the
 * warm-paper default; 'dark' is the warm low-glare night theme; 'contrast' is the
 * high-contrast accessibility theme; 'system' follows the OS via prefers-color-scheme.
 * Stamped on each component host as the `data-ad-theme` attribute.
 */
export type Theme = 'sepia' | 'dark' | 'contrast' | 'system';

const THEMES: readonly Theme[] = ['sepia', 'dark', 'contrast', 'system'];

/**
 * Coerce a stored/unknown theme value to a valid Theme. Settings saved before
 * Paperlight hold the legacy 'light' value — it maps to the new 'sepia' default.
 * Anything else unrecognised also falls back to 'sepia'. Pure: safe in the domain.
 */
export function normalizeTheme(value: unknown): Theme {
  if (value === 'light') return 'sepia';
  return THEMES.includes(value as Theme) ? (value as Theme) : 'sepia';
}

export interface PublicSettings {
  targetLang: string;
  outputFormat: string;
  /**
   * Full prompt envelope override (advanced, #62). `''` = use the built-in envelope;
   * resolved from a legacy stored `promptTemplate` at read time (see `resolvePromptEnvelope`).
   */
  promptEnvelope: string;
  hasKey: boolean;
  theme: Theme;
  /** Provider names that have an API key configured. Keys themselves are never included. */
  configuredProviders: Provider[];
  /**
   * A5: opt-in "Compact gloss" render mode. Absent/false until the reader opts in. Declared
   * optional (unlike `theme`) because PublicSettings literals are built at ~10 call sites +
   * 900+ test assertions, and every concrete reader normalizes a missing value to false (same
   * style `theme` uses via normalizeTheme despite theme being required). Declared
   * `boolean | undefined` (not just `boolean`) to match `exactOptionalPropertyTypes`
   * (tsconfig.base.json) and the wire schema's z.boolean().optional() inferred shape — same
   * pattern this file already uses for SavedWordSense.related above.
   */
  glossMode?: boolean | undefined;
  /** A14: opt-in — double-click a word to define it immediately, bypassing the trigger button.
   * Off (absent/falsy) by default. Read by runLookupWorkflow's selection handler only; nothing
   * on the router/wire path branches on it. */
  doubleClickLookup?: boolean | undefined;
  /** B3: paint saved learning-status words on pages. Default true; legacy stored settings lack the key — every reader applies `?? true`. */
  highlightSavedWords: boolean;
}

/**
 * Derive PublicSettings.hasKey: "does the *selected* provider have a key?".
 * Accepts partial shapes because settings stored before the provider field
 * existed lack `provider`/`openaiApiKey` — those read as Gemini.
 */
export function hasKeyFor(s: {
  provider?: Provider;
  apiKey?: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  customServerUrl?: string;
  customServerToken?: string;
}): boolean {
  const p = activeProviderFor(s);
  if (p === 'openai') return Boolean(s.openaiApiKey);
  if (p === 'anthropic') return Boolean(s.anthropicApiKey);
  if (p === 'custom') return Boolean(s.customServerUrl && s.customServerToken);
  return Boolean(s.apiKey);
}

export function isLookupError(e: unknown): e is LookupError {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e && 'retryable' in e;
}

/**
 * Full settings including the secret API keys.
 *
 * Holds the secret apiKey (Gemini) and openaiApiKey — trusted contexts only
 * (options page / storage adapter). Never assign a Settings value to a wire/reply
 * field; SettingsStore.get() returns PublicSettings. S1.
 *
 * `provider` selects which client answers lookups; `hasKey` (PublicSettings)
 * means "the selected provider has a key". Settings stored before this field
 * existed have no `provider`/`openaiApiKey` — readers default to 'gemini'/''.
 */
export interface Settings extends PublicSettings {
  apiKey: string;
  cacheEnabled: boolean;
  saveHistory: boolean;
  provider: Provider;
  openaiApiKey: string;
  anthropicApiKey: string;
  /** Custom provider: base URL of the owner's lookup server. Trusted contexts only with the token. */
  customServerUrl: string;
  /** Custom provider: the access token. Read only in the service worker and the options page (S1). */
  customServerToken: string;
}

/**
 * B1 — save word (star). Status lifecycle is exactly 2 states, manual only (B5's future job is
 * the toggle UI); 'learning' is the default on first save.
 */
export type SavedWordStatus = 'learning' | 'known';

/**
 * One saved word's context at save time. B1 stores what's trivially available today
 * (word/definition/sentence/url/title); `translation` is '' until B2 does the dedicated work of
 * separating it from the single markdown blob the model returns (see the design spec's "Field
 * sourcing" table for why that split isn't reliably available yet).
 */
export interface SavedWordSense {
  definition: string;
  translation: string;
  sentence: string;
  url: string;
  title: string;
  /**
   * B13: synonyms/antonyms/word-family for this specific sense, captured from a 'related' refine
   * tap and persisted ONLY while this headword is already saved (see savedWordSetRelated). Absent
   * on every entry saved before this card, and on any sense the reader never tapped the chip for
   * — never blocks rendering (per-sense, per design spec §2.4; ADDITIVE under the E1 lock, per
   * docs/ROADMAP.md's Decision Log 2026-07-10 B1/B2 entry which names this exact field).
   * Declared `string[] | undefined` (not just `string[]`) to match `exactOptionalPropertyTypes`
   * (tsconfig.base.json) and the wire schema's z.array().optional() inferred shape — same
   * pattern this file already uses for LookupResult.nudge/translation/related above.
   */
  related?: string[] | undefined;
}

/**
 * B1's ratified entry shape (escalation E1, owner-approved before this card was dispatched).
 * `word` is the case-insensitive unique key (enforced by saved-words-policy's
 * normalizeWordKey — B14 is the future richer merge-on-collision UX, not the uniqueness itself).
 * `senses` starts as a single-entry array; growing it into a real multi-sense collection is
 * B14's job.
 */
export interface SavedWordEntry {
  word: string;
  status: SavedWordStatus;
  savedAt: number;
  senses: SavedWordSense[];
  /**
   * B12: topic tag(s) assigned by "Organize my words," entry-level (not per-sense — a word's
   * topic doesn't vary by which sentence it was met in). ADDITIVE field under the E1 lock
   * (docs/ROADMAP.md §8 Decision Log, B1/B2 entry: future additive fields stay lead-decidable;
   * restructuring/removing a ratified field is a new escalation). Absent or `[]` means "never
   * organized." v1 writes at most one tag per word per Organize run (`[tag]`). Declared
   * `string[] | undefined` (not just `string[]`) to match `exactOptionalPropertyTypes`
   * (tsconfig.base.json) and the wire schema's z.array().optional() inferred shape — same
   * pattern this file already uses for SavedWordSense.related above.
   */
  tags?: string[] | undefined;
}
