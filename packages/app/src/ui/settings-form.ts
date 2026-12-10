import { adoptStyles } from './styles/adopt';
import { BASE_VARS, THEME_CSS, BRAND_MARK_SVG, ICON_SHIELD } from './styles/tokens';
import { DEFAULT_OUTPUT_FORMAT, PROMPT_ENVELOPE } from '../domain/default-template';
import { buildPrompt } from '../domain/prompt-template';
import { normalizeCustomServerUrl } from '../domain/custom-server-url';
import { KEY_PROVIDERS, configuredProvidersFor, type Provider, type Theme } from '../domain/types';
import { normalize, hintFor } from '../domain/key-hygiene';
import { deriveKeyStatusRows, type ShortcutStatusRow } from '../domain/setup-health-policy';

// The Konami code (↑↑↓↓←→←→BA), matched on `KeyboardEvent.code` so it is layout-independent.
const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
] as const;

// Fixed sample fed to the Developer-mode viewer so the assembled prompt is illustrative and
// stable. The title carries an email to demonstrate live PII redaction inside the panel.
const DEV_DEMO = {
  word: 'serendipity',
  context: 'Finding that café was pure serendipity.',
  title: 'Reading list — contact john@example.com',
} as const;

export interface SettingsFormValue {
  provider: Provider;
  apiKey: string;
  openaiApiKey: string;
  anthropicApiKey: string;
  targetLang: string;
  outputFormat: string;
  // Full prompt envelope override (advanced, #62). '' = use the built-in envelope. The textarea
  // is prefilled with the real built-in envelope for editing, but '' is emitted until the user
  // actually edits it (or a legacy custom envelope was supplied).
  promptEnvelope: string;
  cacheEnabled: boolean;
  saveHistory: boolean;
  /** A14: opt-in double-click-to-define. Optional so existing test fixtures that predate this
   * field stay valid; collect()/the `set value()` setter always supply a concrete boolean. */
  doubleClickLookup?: boolean;
  // B3: paint saved learning-status words on pages. See PublicSettings' doc comment (domain/types.ts).
  highlightSavedWords: boolean;
  theme: Theme;
  // A5: opt-in compact-gloss render mode; absent/false until the reader checks the box.
  glossMode?: boolean;
  /** The custom server URL and access token. Hidden: only the Developer panel (Konami code) shows
   * the fields. Optional so existing fixtures stay valid; collect() always supplies both. */
  customServerUrl?: string;
  customServerToken?: string;
  // NOTE: `hasKey` and `configuredProviders` are intentionally absent — they are
  // derived fields computed on save/read and never emitted by the form's 'save' event.
}

// B9: what the 'backup-import' event carries — which merge policy the user picked, and the file
// they chose via the hidden #backup-file input.
export interface BackupImportRequest {
  mode: 'merge' | 'replace';
  file: File;
}

// Per-provider copy for the single key row; the row morphs as the select changes
// so both keys are kept and switching providers never wipes the other key.
const KEY_LABEL: Record<Provider, string> = {
  gemini: 'Gemini API key',
  openai: 'OpenAI API key',
  anthropic: 'Anthropic (Claude) API key',
  custom: 'Access token',
};

// Single source of truth for the "key comes from the build env" wording, shared
// by the inline hint here and the options-page banner so the two never drift.
export const ENV_KEY_NOTICE =
  'Gemini API key is loaded from the GEMINI_API_KEY build env. This field is ignored.';
// Resting copy under the locked field; focus/click swaps it for ENV_KEY_NOTICE.
const ENV_KEY_HINT = 'Locked — supplied by this build. Click to learn more.';
const SERVER_URL_ERROR =
  'Server URL must start with https://, or with http://localhost or http://127.0.0.1.';
// The two lookup server fields. Built only after the Konami code, so before it the page holds
// no control and no text that names the feature. Same row pattern as the API key field.
const SERVER_FIELDS = `
      <label for="server-url">Server URL</label>
      <input id="server-url" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-describedby="server-help" />
      <label for="server-token">Access token</label>
      <div class="keyrow">
        <input id="server-token" type="password" autocomplete="off" aria-describedby="server-help" />
        <button type="button" id="server-token-reveal" aria-label="Show token">Show</button>
      </div>
      <p id="server-help">Stored locally on this device only. Both values are needed.</p>`;
const DEFAULT_KEY_HELP = 'Stored locally on this device only.';
const ENV_KEY_PLACEHOLDER = 'Loaded from GEMINI_API_KEY build env';

// The Theme options the segmented control offers, in display order. Each maps 1:1 to a Theme.
const THEME_OPTIONS: ReadonlyArray<{ pref: Theme; label: string }> = [
  { pref: 'sepia', label: 'Sepia' },
  { pref: 'dark', label: 'Dark' },
  { pref: 'contrast', label: 'High Contrast' },
  { pref: 'system', label: 'Match system' },
];

// Settings is FULLY THEMED in Paperlight (hand-off §5.8, which supersedes any earlier "keep it
// native" guidance): the whole options page wears the --ad-* palette and re-themes live with the
// Theme picker, exactly like the card and side panel — there is no native browser-chrome surface
// left. The host folds in BASE_VARS (sepia default) + THEME_CSS, so stamping data-ad-theme on the
// host re-binds the entire page's semantic layer (not just color-scheme). Every control resolves to
// a token from the §5.8 mapping table; nothing references a CSS system color keyword.
const CSS = `:host{${BASE_VARS};display:block;min-height:100vh;box-sizing:border-box;font:var(--adp-text-body)/var(--adp-leading-body) var(--adp-font-sans);color:var(--ad-ink);background:var(--ad-surface-sunken);color-scheme:light}
${THEME_CSS}
*{box-sizing:border-box}
::selection{background:var(--ad-selection)}
header{display:flex;align-items:center;gap:8px;max-width:640px;margin:0 auto;padding:18px 22px 6px}
.brand{display:inline-flex;align-items:center;gap:8px;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-bold);letter-spacing:var(--adp-tracking-label);color:var(--ad-accent-ink)}
.mark{width:22px;height:22px;flex:none}
.col{max-width:640px;margin:0 auto;padding:2px 22px 26px}
.tryit-cta{margin:0 0 16px;border:1px solid var(--ad-accent);border-radius:12px;padding:16px 20px;background:var(--ad-accent-soft)}
.tryit-cta-h{margin:0 0 6px;font-size:var(--adp-text-body);font-weight:var(--adp-weight-bold);color:var(--ad-ink)}
.tryit-cta-lead{margin:0 0 12px;font-size:var(--adp-text-sm);line-height:1.5;color:var(--ad-ink-soft)}
.tryit-cta-caption{margin:10px 0 0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
h1.title{font-family:var(--adp-font-serif);font-weight:var(--adp-weight-reg);font-size:1.9rem;line-height:1.15;letter-spacing:var(--adp-tracking-head);margin:.2em 0 .6em;color:var(--ad-ink)}
.sec{background:var(--ad-surface);border:1px solid var(--ad-line);border-radius:12px;padding:18px 20px;margin:0 0 16px}
.sec-h{margin:0 0 14px;font-size:var(--adp-text-2xs);font-weight:var(--adp-weight-bold);letter-spacing:.08em;text-transform:uppercase;color:var(--ad-ink-faint)}
label{display:block;margin:16px 0 7px;font-weight:var(--adp-weight-semi);font-size:var(--adp-text-sm);color:var(--ad-ink)}
.sec-h + label{margin-top:0}
label.check{display:flex;align-items:center;gap:10px;margin:6px 0;font-weight:var(--adp-weight-med);font-size:14px;color:var(--ad-ink);cursor:pointer}
label.check input{width:17px;height:17px;flex:none;accent-color:var(--ad-accent);cursor:pointer}
input,select,textarea{font:inherit;width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--ad-line-strong);border-radius:8px;background:var(--ad-surface-sunken);color:var(--ad-ink)}
input:focus,select:focus,textarea:focus{outline:2px solid var(--ad-accent);outline-offset:2px;border-color:var(--ad-accent)}
select{appearance:none;cursor:pointer;padding-right:36px;background:var(--ad-surface-sunken);background-image:linear-gradient(45deg,transparent 50%,var(--ad-ink-faint) 50%),linear-gradient(135deg,var(--ad-ink-faint) 50%,transparent 50%);background-position:calc(100% - 18px) 50%,calc(100% - 13px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
textarea{resize:vertical;font-family:var(--adp-font-mono);font-size:var(--adp-text-sm);line-height:1.55;color:var(--ad-ink-soft);min-height:72px}
.keyrow{display:flex;gap:8px;align-items:stretch}
.keyrow input{flex:1}
input.locked{background:var(--ad-surface-sunken);color:var(--ad-ink-faint);cursor:help}
#key-help,#tpl-help,#server-help{margin:7px 0 0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
#key-hint{margin:7px 0 0;padding:8px 12px;border-radius:6px;border-left:3px solid var(--ad-accent);background:var(--ad-accent-soft);color:var(--ad-ink);font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi)}
#tpl-help{margin:0 0 8px}
.env-notice{display:flex;gap:9px;margin:12px 0 0;padding:10px 13px;background:var(--ad-accent-soft);border-left:3px solid var(--ad-accent);border-radius:6px;font-size:var(--adp-text-sm);line-height:1.5;color:var(--ad-ink)}
.seg{display:inline-flex;flex-wrap:wrap;background:var(--ad-surface-sunken);border:1px solid var(--ad-line);border-radius:10px;padding:3px;gap:2px}
.seg button{appearance:none;border:0;cursor:pointer;font:inherit;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi);color:var(--ad-ink-soft);background:transparent;padding:7px 16px;border-radius:8px;white-space:nowrap;transition:background var(--adp-dur-fast) var(--adp-ease),color var(--adp-dur-fast) var(--adp-ease)}
.seg button[aria-pressed="true"]{background:var(--ad-accent);color:var(--ad-on-accent)}
.seg button:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
.seg-help{margin:10px 0 0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
@media (prefers-reduced-motion:reduce){.seg button{transition:none}}
.inline-actions{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:16px;padding-top:16px;border-top:1px dashed var(--ad-line-strong)}
button{font:inherit;font-weight:var(--adp-weight-semi);font-size:14px;padding:9px 16px;border-radius:8px;cursor:pointer;border:1px solid var(--ad-line-strong);background:transparent;color:var(--ad-ink);white-space:nowrap}
button:hover{background:var(--ad-surface-raised)}
button:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
button.link{border:none;background:none;color:var(--ad-accent-ink);padding:0;font-size:14px;text-decoration:underline;text-underline-offset:2px}
button.link:hover{background:none;text-decoration:none}
.savebar{position:sticky;bottom:0;z-index:1;display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:16px -22px 0;padding:14px 22px;background:var(--ad-surface);border-top:1px solid var(--ad-line)}
.savebar .dirty{font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi);color:var(--ad-accent-ink)}
button.primary{background:var(--ad-accent);border-color:transparent;color:var(--ad-on-accent);padding:11px 22px}
button.primary:hover{filter:brightness(1.06);background:var(--ad-accent)}
.savebar .muted{font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
#status{margin:16px 0 0;padding:12px 14px;border-radius:6px;border-left:3px solid var(--ad-accent);background:var(--ad-accent-soft);color:var(--ad-ink);font-size:14px;font-weight:var(--adp-weight-semi)}
#status.error{border-left-color:var(--ad-error);background:var(--ad-surface-raised);color:var(--ad-error)}
footer{display:flex;align-items:center;gap:6px;max-width:640px;margin:0 auto;padding:13px 22px 18px;border-top:1px solid var(--ad-line);font-size:var(--adp-text-2xs);color:var(--ad-ink-faint)}
footer svg{width:13px;height:13px;flex:none}
details.advanced{margin:2px 0 0}
details.advanced>summary{cursor:pointer;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi);color:var(--ad-ink-soft);padding:6px 0;list-style:none;user-select:none}
details.advanced>summary::-webkit-details-marker{display:none}
details.advanced>summary::before{content:"▸";display:inline-block;margin-right:8px;color:var(--ad-ink-faint);transition:transform var(--adp-dur-fast) var(--adp-ease)}
details.advanced[open]>summary::before{transform:rotate(90deg)}
details.advanced>summary:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px;border-radius:4px}
#envelope-help{margin:8px 0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
#backup-help{margin:0 0 10px;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
#envelope{min-height:180px}
#devpanel{opacity:1}
#devpanel.unlocked{animation:dev-reveal var(--adp-dur-fast) var(--adp-ease)}
@keyframes dev-reveal{from{opacity:0}to{opacity:1}}
#devmode{margin:0 0 10px;font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi);color:var(--ad-ink-soft)}
#devprompt{margin:0;font-family:var(--adp-font-mono,monospace);font-size:var(--adp-text-2xs);background:var(--ad-surface-raised);border:1px solid var(--ad-line);border-radius:var(--adp-radius-control);padding:10px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ad-ink-soft)}
@media (prefers-reduced-motion:reduce){details.advanced>summary::before{transition:none}#devpanel.unlocked{animation:none}}
.health-group-h{margin:14px 0 8px;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi);color:var(--ad-ink)}
.sec-h + .health-group-h{margin-top:0}
.health-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--ad-line)}
.health-row:last-child{border-bottom:none}
.health-label{flex:1;font-size:var(--adp-text-sm);color:var(--ad-ink)}
.health-badge{font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi);color:var(--ad-error)}
.health-badge.ok{color:var(--ad-accent-ink)}
.health-row .health-fix{padding:4px 0}
.health-hint{margin:8px 0 0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
.health-url{font-family:var(--adp-font-mono);background:var(--ad-surface-sunken);padding:2px 6px;border-radius:4px;user-select:all}
#quiet-help{margin:7px 0 12px;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
.quiet-list{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.quiet-list li:not(.quiet-empty){display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;background:var(--ad-surface-sunken);border:1px solid var(--ad-line);border-radius:8px;font-size:var(--adp-text-sm);color:var(--ad-ink)}
.quiet-list button{padding:5px 11px;font-size:var(--adp-text-xs)}
.quiet-empty{margin:0;font-size:var(--adp-text-xs);color:var(--ad-ink-faint)}
[hidden]{display:none}`;

const MARKUP = `<header><span class="brand">${BRAND_MARK_SVG}<span>AI Dictionary</span></span></header>
<form>
  <div class="col">
    <h1 class="title">Settings</h1>
    <section class="tryit-cta" id="tryit-cta" hidden aria-labelledby="tryit-cta-h">
      <h2 class="tryit-cta-h" id="tryit-cta-h">Try it now</h2>
      <p class="tryit-cta-lead">
        See a real definition card in seconds, on a practice page — using your own key.
      </p>
      <div class="inline-actions">
        <button type="button" id="tryit-open" class="primary">Try it on a real page</button>
      </div>
      <p class="tryit-cta-caption">
        Uses your key — nothing runs until you select a word and click Define there.
      </p>
    </section>
    <section class="sec" aria-labelledby="sec-conn">
      <h2 class="sec-h" id="sec-conn">Connection</h2>
      <label for="provider">AI provider</label>
      <select id="provider">
        <option value="gemini">Gemini (Google)</option>
        <option value="openai">ChatGPT (OpenAI)</option>
        <option value="anthropic">Claude (Anthropic)</option>
      </select>
      <label for="key" id="key-label">Gemini API key</label>
      <div class="keyrow">
        <input id="key" type="password" autocomplete="off" aria-describedby="key-help" />
        <button type="button" id="reveal" aria-label="Reveal API key">Show</button>
      </div>
      <p id="key-help">Stored locally on this device only.</p>
      <p id="key-hint" aria-live="polite" hidden></p>
      <p id="env-notice" class="env-notice" hidden></p>
    </section>
    <section class="sec" aria-labelledby="sec-health">
      <h2 class="sec-h" id="sec-health">Check my setup</h2>
      <p class="health-group-h">API keys</p>
      ${KEY_PROVIDERS.map(
        (p) => `<div class="health-row" id="key-status-${p}">
        <span class="health-label">${KEY_LABEL[p]}</span>
        <span class="health-badge" id="key-status-${p}-badge">Missing</span>
        <button type="button" class="link health-fix" id="key-status-${p}-fix" hidden>Add key</button>
      </div>`,
      ).join('')}
      <p class="health-group-h">Connection</p>
      <div class="health-row">
        <span class="health-label" id="health-active-label">Gemini responds</span>
        <button type="button" id="test">Test connection</button>
      </div>
      <p class="health-hint">Sends one real request to your active provider — uses a small
        amount of your own API quota. Runs only when you click it; nothing runs in the
        background.</p>
      <p class="health-group-h">Keyboard shortcuts</p>
      <div id="shortcut-rows"></div>
      <div class="inline-actions">
        <button type="button" id="assign-shortcuts" class="link">Assign shortcuts</button>
      </div>
      <p class="health-hint">Opens <code>chrome://extensions/shortcuts</code> in a new tab. If
        nothing opens, copy this address into a new tab yourself:
        <code class="health-url">chrome://extensions/shortcuts</code></p>
    </section>
    <section class="sec" aria-labelledby="sec-trans">
      <h2 class="sec-h" id="sec-trans">Translation</h2>
      <label for="target">Target language</label>
      <select id="target"><option value="vi">Vietnamese</option><option value="en">English</option></select>
      <label for="tpl">Card format</label>
      <p id="tpl-help">Describe how the answer card is laid out. The selected word, its
        sentence, the page title, and the safety rules are always sent automatically.</p>
      <textarea id="tpl" rows="5"></textarea>
      <div class="inline-actions">
        <button type="button" id="reset-tpl">Restore default</button>
      </div>
      <details class="advanced">
        <summary>Advanced</summary>
        <p id="envelope-help">Full prompt envelope — placeholders: {word} {context} {target_lang}
          {source_lang} {title} {output_format}. Editing this takes over the built-in safety
          constraints. Leave it as-is to keep the default.</p>
        <textarea id="envelope" rows="10" spellcheck="false"></textarea>
        <div class="inline-actions">
          <button type="button" id="envelope-reset">Reset to default</button>
        </div>
      </details>
    </section>
    <section class="sec" id="devpanel" aria-labelledby="sec-dev" hidden>
      <h2 class="sec-h" id="sec-dev">Developer mode</h2>
      <p id="devmode"></p>
      <pre id="devprompt"></pre>
      <div id="devserver"></div>
    </section>
    <section class="sec" aria-labelledby="sec-look">
      <h2 class="sec-h" id="sec-look">Appearance</h2>
      <label id="theme-label">Theme</label>
      <div class="seg" id="theme" role="group" aria-labelledby="theme-label">
        ${THEME_OPTIONS.map(
          (o) =>
            // Sepia is the default pressed segment until value hydration presses the stored theme.
            `<button type="button" data-pref="${o.pref}" aria-pressed="${o.pref === 'sepia'}">${o.label}</button>`,
        ).join('')}
      </div>
      <p class="seg-help">Changes how the lookup card and side panel look. Saved on this device only.</p>
      <div class="row" id="gloss-mode-row" hidden>
        <label class="check"><input type="checkbox" id="gloss-mode" /> Compact gloss</label>
        <p class="seg-help" id="gloss-mode-help">
          Define shows a one-line translation next to the word — click it to open the full card.
          Falls back to the full card automatically when no one-line translation is available.
        </p>
      </div>
    </section>
    <section class="sec" aria-labelledby="sec-trigger">
      <h2 class="sec-h" id="sec-trigger">Trigger</h2>
      <label class="check"><input type="checkbox" id="dblclick-lookup" /> Double-click to define</label>
      <p class="seg-help">
        Off by default. Double-click a word to look it up immediately, skipping the Define button — each
        double-click spends a lookup. Never fires in text fields, form controls, or editable text.
      </p>
    </section>
    <section class="sec" aria-labelledby="sec-priv">
      <h2 class="sec-h" id="sec-priv">Privacy &amp; data</h2>
      <label class="check"><input type="checkbox" id="cache" /> Cache lookups</label>
      <label class="check"><input type="checkbox" id="history" /> Save history</label>
      <label class="check"><input type="checkbox" id="highlight-saved" /> Highlight saved words on pages</label>
      <label class="check"><input type="checkbox" id="error-reporting" /> Send anonymous error reports</label>
      <div class="inline-actions">
        <button type="button" id="clear-cache">Clear cache</button>
        <button type="button" id="clear-history">Clear history</button>
        <button type="button" id="export" class="link">Export history</button>
      </div>
    </section>
    <section class="sec" aria-labelledby="sec-saved">
      <h2 class="sec-h" id="sec-saved">Saved words</h2>
      <p id="saved-help">
        Export every saved word as an Anki-importable deck, or as CSV/Markdown for other tools. Your API
        key is never included.
      </p>
      <div class="inline-actions">
        <button type="button" id="export-anki-tsv" class="link">Export Anki deck (TSV)</button>
        <button type="button" id="export-anki-csv" class="link">Export CSV</button>
        <button type="button" id="export-anki-md" class="link">Export Markdown</button>
      </div>
    </section>
    <section class="sec" aria-labelledby="sec-backup">
      <h2 class="sec-h" id="sec-backup">Backup &amp; restore</h2>
      <p id="backup-help">
        Save your saved words, history, and settings as one file — everything except your API key.
        Import merges with what's already on this device, or replaces it entirely.
      </p>
      <div class="inline-actions">
        <button type="button" id="backup-export" class="link">Export backup</button>
        <button type="button" id="backup-import-merge">Import (merge)</button>
        <button type="button" id="backup-import-replace">Import (replace)</button>
      </div>
      <input type="file" id="backup-file" accept="application/json" hidden />
    </section>
    <section class="sec" aria-labelledby="sec-quiet">
      <h2 class="sec-h" id="sec-quiet">Quiet sites</h2>
      <p id="quiet-help">
        The Define button never appears on these sites. The keyboard shortcut still works there.
      </p>
      <div class="keyrow">
        <input id="quiet-domain" type="text" autocomplete="off" placeholder="example.com" />
        <button type="button" id="quiet-add">Add</button>
      </div>
      <ul id="quiet-list" class="quiet-list"></ul>
    </section>
    <div class="savebar">
      <button type="submit" id="save" class="primary">Save settings</button>
      <span class="muted">Changes apply after saving</span>
      <span id="dirty" class="dirty" hidden>● Unsaved changes</span>
    </div>
    <p id="status" role="status" aria-live="polite" hidden></p>
  </div>
</form>
<footer>${ICON_SHIELD}<span>Stays on your device</span></footer>`;

export class SettingsForm extends HTMLElement {
  private root!: ShadowRoot;
  private _pendingValue: SettingsFormValue | null = null;
  // When the build baked in GEMINI_API_KEY the stored Gemini key is irrelevant
  // (the SW ignores it), so the field is locked while Gemini is selected. We
  // still echo the stored key back on save so toggling this state never
  // silently wipes what the user had entered.
  private _keyFromEnv = false;
  private _glossModeAvailable = false;
  private _errorReporting = false;
  private _provider: Provider = 'gemini';
  // One stash per provider; the visible #key field shows only the selected
  // provider's key and is committed back into the stash before any switch/save.
  private _keys: Record<Provider, string> = { gemini: '', openai: '', anthropic: '', custom: '' };
  // The envelope textarea is prefilled with the built-in envelope for editing, so a non-empty
  // textarea does NOT by itself mean an override. This flag records whether the current textarea
  // content is a real override (a legacy custom envelope was hydrated, or the user typed) — only
  // then does `collect()` emit it; otherwise it emits '' (= "use the built-in envelope").
  private _envelopeEdited = false;
  // Konami-gated Developer mode: how many sequence keys have matched so far, and whether the
  // panel is revealed. Both are session-only — never persisted (a reload re-locks the panel).
  private _konamiProgress = 0;
  private _devUnlocked = false;
  // The two lookup server values. The fields exist in the DOM only after the code, so these
  // hold the saved values until then, and collect() echoes them back unchanged.
  private _serverUrl = '';
  private _serverToken = '';
  // Bound once so add/removeEventListener reference the SAME function across connect/disconnect.
  private readonly _onKonamiKey = (e: KeyboardEvent): void => this.handleKonamiKey(e);
  // A16: the save bar shows an "Unsaved changes" cue while the form holds unsaved edits.
  private _dirty = false;
  // B9: which import mode was requested — set just before the hidden file input is opened, read
  // (and cleared) by its 'change' listener.
  private _backupImportMode: 'merge' | 'replace' | null = null;
  // C6: armed by enterFixKeyMode(), consumed by exactly the next Save.
  private _autoRetestArmed = false;
  private _shortcuts: ShortcutStatusRow[] = [];
  // A13: the current quiet-sites list, fetched by the composition root over `quiet.list` and
  // re-set after every add/remove reply. Deliberately absent from SettingsFormValue/collect() —
  // quiet sites persist via their own quiet.add/quiet.remove wire round trip, not the settings
  // save flow (design spec §2.2/§2.3), mirroring errorReporting's own exclusion.
  private _quietSites: string[] = [];

  connectedCallback(): void {
    if (this.shadowRoot) return;
    this.root = this.attachShadow({ mode: 'open' });
    adoptStyles(this.root, CSS);
    this.root.innerHTML = MARKUP; // s4: static-template — own fixed template (MARKUP const above), no model content

    this.q<HTMLButtonElement>('#reveal').addEventListener('click', () => {
      const key = this.q<HTMLInputElement>('#key');
      const revealBtn = this.q<HTMLButtonElement>('#reveal');
      key.type = key.type === 'password' ? 'text' : 'password';
      revealBtn.setAttribute('aria-label', key.type === 'text' ? 'Hide API key' : 'Reveal API key');
    });

    // A locked field is read-only (not `disabled`) precisely so it still takes
    // focus on tab/click — that is what lets us surface the full notice here.
    const key = this.q<HTMLInputElement>('#key');
    const help = this.q<HTMLElement>('#key-help');
    key.addEventListener('focus', () => {
      if (this.isKeyLocked()) help.textContent = ENV_KEY_NOTICE;
    });
    key.addEventListener('blur', () => {
      if (this.isKeyLocked()) help.textContent = ENV_KEY_HINT;
    });
    key.addEventListener('input', () => this.refreshKeyHint());
    key.addEventListener('input', () => this.renderHealthRows());
    this.q<HTMLSelectElement>('#provider').addEventListener('change', () => {
      this.commitKeyField();
      this._provider = this.q<HTMLSelectElement>('#provider').value as Provider;
      this.syncKeyField();
      this.renderHealthRows();
    });
    // Live theme preview: the shadow CSS folds in THEME_CSS keyed on :host([data-ad-theme="…"]),
    // so stamping the host attribute the instant a segment is pressed re-themes the WHOLE page (the
    // --ad-* palette, not just color-scheme). Persistence still happens only on Save (the
    // composition root re-stamps the same attribute then).
    this.q<HTMLElement>('#theme').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-pref]');
      if (!btn) return;
      this.setThemePref(btn.dataset['pref'] as Theme);
      this.markDirty();
    });
    this.q<HTMLFormElement>('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const server = this.readServerFields();
      if (server.url !== '' && normalizeCustomServerUrl(server.url) === undefined) {
        this.setStatus(SERVER_URL_ERROR, 'error');
        return;
      }
      this.dispatchEvent(
        new CustomEvent<SettingsFormValue>('save', {
          detail: this.collect(),
          bubbles: true,
          composed: true,
        }),
      );
      this.clearDirty();
    });
    // Mark the form dirty on any edit to a save-form control so the sticky bar can cue it.
    // #error-reporting is excluded — it persists via its own event and is not part of
    // SettingsFormValue, so toggling it is not an unsaved *settings* change.
    const markDirtyOnEdit = (e: Event): void => {
      if ((e.target as HTMLElement | null)?.id === 'error-reporting') return;
      this.markDirty();
    };
    const dirtyForm = this.q<HTMLFormElement>('form');
    dirtyForm.addEventListener('input', markDirtyOnEdit);
    dirtyForm.addEventListener('change', markDirtyOnEdit);
    this.relay('#tryit-open', 'tryit-open');
    this.relay('#test', 'test-connection');
    this.relay('#clear-cache', 'clear-cache');
    this.relay('#clear-history', 'clear-history');
    this.relay('#export', 'export-history');
    this.relay('#export-anki-tsv', 'export-anki-tsv');
    this.relay('#export-anki-csv', 'export-anki-csv');
    this.relay('#export-anki-md', 'export-anki-md');
    this.relay('#backup-export', 'backup-export');
    this.q<HTMLButtonElement>('#backup-import-merge').addEventListener('click', () =>
      this.startBackupImport('merge'),
    );
    this.q<HTMLButtonElement>('#backup-import-replace').addEventListener('click', () =>
      this.startBackupImport('replace'),
    );
    this.q<HTMLInputElement>('#backup-file').addEventListener('change', () => {
      const input = this.q<HTMLInputElement>('#backup-file');
      const file = input.files?.[0];
      input.value = ''; // reset so re-selecting the same file still fires 'change' next time
      const mode = this._backupImportMode;
      this._backupImportMode = null;
      if (!file || !mode) return;
      this.dispatchEvent(
        new CustomEvent<BackupImportRequest>('backup-import', {
          detail: { mode, file },
          bubbles: true,
          composed: true,
        }),
      );
    });
    this.relay('#assign-shortcuts', 'open-shortcuts-page');
    for (const p of KEY_PROVIDERS) {
      this.q<HTMLButtonElement>(`#key-status-${p}-fix`).addEventListener('click', () =>
        this.jumpToProviderKey(p),
      );
    }
    this.q<HTMLInputElement>('#error-reporting').addEventListener('change', () => {
      this.dispatchEvent(
        new CustomEvent<{ enabled: boolean }>('error-reporting-change', {
          detail: { enabled: this.q<HTMLInputElement>('#error-reporting').checked },
          bubbles: true,
          composed: true,
        }),
      );
    });
    this.q<HTMLButtonElement>('#reset-tpl').addEventListener('click', () =>
      this.restoreDefaultTemplate(),
    );
    this.q<HTMLButtonElement>('#quiet-add').addEventListener('click', () => {
      const input = this.q<HTMLInputElement>('#quiet-domain');
      const domain = input.value.trim();
      if (domain.length === 0) return;
      this.dispatchEvent(
        new CustomEvent<{ domain: string }>('add-quiet-site', {
          detail: { domain },
          bubbles: true,
          composed: true,
        }),
      );
      input.value = '';
    });
    // Any edit to the envelope textarea promotes its content to a real override, and (once
    // unlocked) live-refreshes the Developer-mode preview.
    this.q<HTMLTextAreaElement>('#envelope').addEventListener('input', () => {
      this._envelopeEdited = true;
      this.renderDevPanel();
    });
    this.q<HTMLButtonElement>('#envelope-reset').addEventListener('click', () =>
      this.resetEnvelope(),
    );
    // The card-format field also feeds the assembled prompt, so refresh the preview on its edits.
    this.q<HTMLTextAreaElement>('#tpl').addEventListener('input', () => this.renderDevPanel());
    // The Konami listener is on window (not the shadow) so the code works with focus anywhere on
    // the page; it is removed in disconnectedCallback to avoid a leak.
    window.addEventListener('keydown', this._onKonamiKey);

    if (this._pendingValue !== null) {
      this.value = this._pendingValue;
      this._pendingValue = null;
    }
    // Enforce the lock last so it wins over any value just hydrated above.
    this.syncKeyField();
    this.syncGlossRow();
    this.q<HTMLInputElement>('#error-reporting').checked = this._errorReporting;
    this.renderHealthRows();
    // Deliberately NOT rendered here (unlike renderHealthRows): rendering the empty state puts a
    // <p class="quiet-empty"> inside the <ul>, which is a real list-structure a11y violation
    // (axe "list": <ul>/<ol> must only directly contain <li>/<script>/<template>). Mirrors
    // renderShortcutRows(), which is likewise driven only by its setter — #quiet-list stays a
    // genuinely empty, violation-free <ul> until the composition root supplies quietSites.
  }

  disconnectedCallback(): void {
    window.removeEventListener('keydown', this._onKonamiKey);
  }

  /**
   * Advance the Konami matcher on each window keydown. Keys typed into a form control
   * (input/textarea/select) never advance — otherwise typing "ba" into the envelope editor would
   * count. `composedPath()[0]` (not `e.target`, which is retargeted to the host at the shadow
   * boundary) identifies the true focused element. Never calls preventDefault. On the final match
   * the Developer panel is revealed; any mismatch resets progress (to 1 iff the mismatched key is
   * itself the first key of the sequence).
   */
  private handleKonamiKey(e: KeyboardEvent): void {
    if (this._devUnlocked) return;
    const origin = e.composedPath()[0];
    if (origin instanceof HTMLElement) {
      const tag = origin.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    }
    if (e.code === KONAMI_SEQUENCE[this._konamiProgress]) {
      this._konamiProgress += 1;
      if (this._konamiProgress === KONAMI_SEQUENCE.length) this.unlockDevMode();
    } else {
      this._konamiProgress = e.code === KONAMI_SEQUENCE[0] ? 1 : 0;
    }
  }

  /** Reveal the Developer panel (session-only) with a subtle fade, and render the assembled prompt. */
  private unlockDevMode(): void {
    this._devUnlocked = true;
    const panel = this.q<HTMLElement>('#devpanel');
    panel.hidden = false;
    panel.classList.add('unlocked');
    this.renderServerFields();
    this.renderDevPanel();
    this.setStatus('Developer mode unlocked');
  }

  /** Build the two lookup server fields (static template, no user content) and fill them. */
  private renderServerFields(): void {
    const host = this.q<HTMLElement>('#devserver');
    host.innerHTML = SERVER_FIELDS; // s4: static-template — own fixed template (SERVER_FIELDS const), no model content
    this.q<HTMLInputElement>('#server-url').value = this._serverUrl;
    this.q<HTMLInputElement>('#server-token').value = this._serverToken;
    this.q<HTMLButtonElement>('#server-token-reveal').addEventListener('click', () => {
      const token = this.q<HTMLInputElement>('#server-token');
      token.type = token.type === 'password' ? 'text' : 'password';
      this.q<HTMLButtonElement>('#server-token-reveal').setAttribute(
        'aria-label',
        token.type === 'text' ? 'Hide token' : 'Show token',
      );
    });
  }

  /** Read the two values: the live fields once shown, else the saved values. */
  private readServerFields(): { url: string; token: string } {
    if (!this._devUnlocked) return { url: this._serverUrl, token: this._serverToken };
    this._serverUrl = this.q<HTMLInputElement>('#server-url').value.trim();
    this._serverToken = this.q<HTMLInputElement>('#server-token').value.trim();
    return { url: this._serverUrl, token: this._serverToken };
  }

  /**
   * Render the exact prompt the current settings would send, for a fixed demo selection. Text is
   * written via textContent into a <pre> (never innerHTML) so a crafted envelope cannot inject
   * markup (rule-sanitize-model-output). No-op until the panel is unlocked.
   */
  private renderDevPanel(): void {
    if (!this._devUnlocked || !this.shadowRoot) return;
    const envelope = this._envelopeEdited ? this.q<HTMLTextAreaElement>('#envelope').value : '';
    this.q<HTMLElement>('#devmode').textContent =
      envelope !== '' ? 'Advanced — custom envelope' : 'Basic — default envelope';
    this.q<HTMLElement>('#devprompt').textContent = buildPrompt(
      this.q<HTMLTextAreaElement>('#tpl').value,
      {
        word: DEV_DEMO.word,
        context: DEV_DEMO.context,
        target_lang: this.q<HTMLSelectElement>('#target').value,
        title: DEV_DEMO.title,
      },
      envelope,
    );
  }

  /** Lock the Gemini key field because the build supplies GEMINI_API_KEY itself. */
  set keyFromEnv(on: boolean) {
    this._keyFromEnv = on;
    if (this.shadowRoot) this.syncKeyField();
    if (this.shadowRoot) this.renderHealthRows();
  }
  get keyFromEnv(): boolean {
    return this._keyFromEnv;
  }

  /** C3: show/hide the post-activation "Try it now" CTA. Set true exactly once, by the
   * composition root, right after a verified activation succeeds (see options.ts). */
  set tryIt(show: boolean) {
    if (!this.shadowRoot) return;
    this.q<HTMLElement>('#tryit-cta').hidden = !show;
  }

  /**
   * Current error-reporting consent (granted = checked). Wired to the errlog
   * consent store via the composition root, NOT the settings save flow — so it
   * is deliberately absent from SettingsFormValue/collect().
   */
  set errorReporting(on: boolean) {
    this._errorReporting = on;
    if (this.shadowRoot) this.q<HTMLInputElement>('#error-reporting').checked = on;
  }
  get errorReporting(): boolean {
    return this._errorReporting;
  }

  set quietSites(list: string[]) {
    this._quietSites = list;
    if (this.shadowRoot) this.renderQuietList();
  }
  get quietSites(): string[] {
    return this._quietSites;
  }

  /**
   * A5: shows/hides the "Compact gloss" row. Default false — the checkbox always exists in the DOM
   * and always round-trips through collect()/set value() regardless of visibility (mirrors
   * keyFromEnv's "present in the DOM, hidden until flagged" shape). Chrome's composition root sets
   * this true; Safari's never does, so the row stays hidden there.
   */
  set glossModeAvailable(v: boolean) {
    this._glossModeAvailable = v;
    if (this.shadowRoot) this.syncGlossRow();
  }
  get glossModeAvailable(): boolean {
    return this._glossModeAvailable;
  }
  private syncGlossRow(): void {
    this.q<HTMLElement>('#gloss-mode-row').hidden = !this._glossModeAvailable;
  }

  /** C9: the current keyboard-shortcut assignment state, supplied by the composition root (the
   * only layer allowed to call `chrome.commands.getAll()`). Renders one row per entry; empty
   * until the composition root's first `chrome.commands.getAll()` resolves. */
  set shortcuts(rows: ShortcutStatusRow[]) {
    this._shortcuts = rows;
    if (this.shadowRoot) this.renderShortcutRows();
  }
  get shortcuts(): ShortcutStatusRow[] {
    return this._shortcuts;
  }

  private renderShortcutRows(): void {
    const container = this.q<HTMLElement>('#shortcut-rows');
    container.replaceChildren(
      ...this._shortcuts.map((row) => {
        const div = document.createElement('div');
        div.className = 'health-row';
        const label = document.createElement('span');
        label.className = 'health-label';
        label.textContent = row.description || row.name;
        const badge = document.createElement('span');
        badge.className = 'health-badge';
        badge.classList.toggle('ok', row.assigned);
        badge.textContent = row.assigned ? 'Assigned' : 'Not assigned';
        div.append(label, badge);
        return div;
      }),
    );
  }

  /** The env lock applies to the Gemini key only — OpenAI keys always come from the user. */
  private isKeyLocked(): boolean {
    return this._keyFromEnv && this._provider === 'gemini';
  }

  /** Stash the visible key into the selected provider's slot (locked field never overwrites). */
  private commitKeyField(): void {
    if (!this.isKeyLocked())
      this._keys[this._provider] = normalize(this.q<HTMLInputElement>('#key').value);
  }

  /** The Theme currently pressed in the segmented control (defaults to sepia if none is). */
  private getThemePref(): Theme {
    const pressed = this.root.querySelector<HTMLButtonElement>(
      '#theme button[aria-pressed="true"]',
    );
    return (pressed?.dataset['pref'] as Theme) ?? 'sepia';
  }

  /** Press the segment for `pref` (clearing the others) and stamp it for the live preview. */
  private setThemePref(pref: Theme): void {
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('#theme button[data-pref]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset['pref'] === pref));
    }
    this.setAttribute('data-ad-theme', pref);
  }

  /** Re-render the key row for the selected provider, including the env lock state. */
  private syncKeyField(): void {
    const key = this.q<HTMLInputElement>('#key');
    const reveal = this.q<HTMLButtonElement>('#reveal');
    const help = this.q<HTMLElement>('#key-help');
    const envNotice = this.q<HTMLElement>('#env-notice');
    this.q<HTMLElement>('#key-label').textContent = KEY_LABEL[this._provider];
    if (this.isKeyLocked()) {
      key.readOnly = true;
      key.value = '';
      key.type = 'text';
      key.placeholder = ENV_KEY_PLACEHOLDER;
      key.classList.add('locked');
      key.setAttribute('aria-readonly', 'true');
      reveal.hidden = true;
      help.textContent = ENV_KEY_HINT;
      envNotice.textContent = ENV_KEY_NOTICE;
      envNotice.hidden = false;
    } else {
      key.readOnly = false;
      key.type = 'password';
      this.q<HTMLButtonElement>('#reveal').setAttribute('aria-label', 'Reveal API key');
      key.value = this._keys[this._provider];
      key.placeholder = '';
      key.classList.remove('locked');
      key.removeAttribute('aria-readonly');
      reveal.hidden = false;
      help.textContent = DEFAULT_KEY_HELP;
      envNotice.hidden = true;
    }
    this.refreshKeyHint();
  }

  /**
   * C9: recompute + repaint the "API keys" rows and the active-provider label. Reads the key
   * currently displayed in `#key` for the SELECTED provider (live, before Save) and the stashed
   * `_keys` for every other provider.
   */
  private renderHealthRows(): void {
    if (!this.shadowRoot) return;
    const keys = { ...this._keys };
    if (!this.isKeyLocked()) keys[this._provider] = this.q<HTMLInputElement>('#key').value;
    const configured = configuredProvidersFor(
      { apiKey: keys.gemini, openaiApiKey: keys.openai, anthropicApiKey: keys.anthropic },
      { envGeminiKey: this._keyFromEnv },
    );
    for (const row of deriveKeyStatusRows(configured)) {
      const badge = this.q<HTMLElement>(`#key-status-${row.provider}-badge`);
      badge.textContent = row.configured ? 'Configured' : 'Missing';
      badge.classList.toggle('ok', row.configured);
      this.q<HTMLButtonElement>(`#key-status-${row.provider}-fix`).hidden = row.configured;
    }
    this.q<HTMLElement>('#health-active-label').textContent =
      `${KEY_LABEL[this._provider].replace(' API key', '')} responds`;
  }

  /** C9: switch the Connection section to `provider` and focus its key field — the "Add key" fix. */
  private jumpToProviderKey(provider: Provider): void {
    this.commitKeyField();
    this._provider = provider;
    this.q<HTMLSelectElement>('#provider').value = provider;
    this.syncKeyField();
    this.renderHealthRows();
    this.q<HTMLInputElement>('#key').focus();
  }

  /** C5: live, non-blocking hint when the visible provider's key looks like a different
   * provider's or is implausibly short/malformed — never blocks Save (roadmap C5 scope fence).
   * Suppressed entirely while the field is env-locked (nothing the user typed to hint about). */
  private refreshKeyHint(): void {
    const el = this.q<HTMLElement>('#key-hint');
    if (this.isKeyLocked()) {
      el.hidden = true;
      return;
    }
    const hint = hintFor(this._provider, normalize(this.q<HTMLInputElement>('#key').value));
    el.textContent = hint?.message ?? '';
    el.hidden = hint === null;
  }

  /**
   * Surface the outcome of an action (save, test, clear, export) to the user.
   * Empty text hides the line. Text is set via textContent — never innerHTML —
   * so it can never inject model-influenced HTML (rule-sanitize-model-output).
   */
  setStatus(text: string, tone: 'ok' | 'error' = 'ok'): void {
    const status = this.q<HTMLElement>('#status');
    status.textContent = text;
    status.hidden = text.length === 0;
    status.classList.toggle('error', tone === 'error');
  }

  /**
   * C6: entered once, right after mount, when options.ts finds the invalid-key deep-link flag
   * pending. Focuses the key field (revealing the env-lock notice via the existing focus listener
   * if the field happens to be locked) and shows likely-cause copy on the existing status line.
   * Arms exactly one auto-retest, consumed by the very next Save.
   */
  enterFixKeyMode(): void {
    this._autoRetestArmed = true;
    const key = this.q<HTMLInputElement>('#key');
    key.focus();
    if (!this.isKeyLocked()) key.select();
    this.setStatus(
      'Your key was rejected. Common causes: a typo, an expired or revoked key, or a key copied ' +
        "for a different provider. Paste the correct key and Save — we'll retest it for you.",
      'error',
    );
  }

  /** One-shot consume: true exactly once, for the Save immediately following enterFixKeyMode(). */
  consumeAutoRetest(): boolean {
    const armed = this._autoRetestArmed;
    this._autoRetestArmed = false;
    return armed;
  }

  /** Flag the form as holding unsaved edits and reflect it in the sticky save bar. */
  private markDirty(): void {
    this._dirty = true;
    this.refreshDirty();
  }
  /** Clear the unsaved-edits state (on save dispatch, and on hydration = clean baseline). */
  private clearDirty(): void {
    this._dirty = false;
    this.refreshDirty();
  }
  /** Swap the resting hint for the "Unsaved changes" cue (or back) to match `_dirty`. */
  private refreshDirty(): void {
    if (!this.shadowRoot) return;
    this.q<HTMLElement>('#dirty').hidden = !this._dirty;
    this.q<HTMLElement>('.savebar .muted').hidden = this._dirty;
  }

  /**
   * Re-populate the card-format field with the shipped DEFAULT_OUTPUT_FORMAT.
   * Fills the field only — the user must still Save (matches the form's
   * "Changes apply after saving" contract). If the field already holds the
   * default there is nothing to lose, so we skip the confirm and just say so;
   * a customized field prompts a confirm() before its contents are replaced.
   */
  private restoreDefaultTemplate(): void {
    const tpl = this.q<HTMLTextAreaElement>('#tpl');
    if (tpl.value === DEFAULT_OUTPUT_FORMAT) {
      this.setStatus('Card format is already the default.');
      return;
    }
    const ok = window.confirm(
      'Replace your card format with the default? Your current format will be lost.',
    );
    if (!ok) return;
    tpl.value = DEFAULT_OUTPUT_FORMAT;
    this.markDirty();
    this.setStatus('Card format restored — Save settings to apply.');
  }

  private renderQuietList(): void {
    const ul = this.q<HTMLUListElement>('#quiet-list');
    ul.replaceChildren();
    if (this._quietSites.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'quiet-empty';
      empty.textContent = 'No muted sites yet.';
      ul.append(empty);
      return;
    }
    for (const domain of this._quietSites) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = domain;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Unmute ${domain}`);
      remove.addEventListener('click', () => {
        this.dispatchEvent(
          new CustomEvent<{ domain: string }>('remove-quiet-site', {
            detail: { domain },
            bubbles: true,
            composed: true,
          }),
        );
      });
      li.append(label, remove);
      ul.append(li);
    }
  }

  /**
   * B9: "Import (replace)" is destructive (wipes existing saved words + history before writing
   * the file's contents) — gate it behind a confirm(), mirroring restoreDefaultTemplate's
   * existing confirm-before-destructive-action pattern. "Import (merge)" needs no confirm — it
   * only adds/updates, never deletes.
   */
  private startBackupImport(mode: 'merge' | 'replace'): void {
    if (mode === 'replace') {
      const ok = window.confirm(
        'Replace ALL saved words and history with this backup file? Anything not in the file ' +
          'will be deleted. This cannot be undone.',
      );
      if (!ok) return;
    }
    this._backupImportMode = mode;
    this.q<HTMLInputElement>('#backup-file').click();
  }

  /**
   * Reset the Advanced envelope back to the built-in default: re-prefill the textarea with the
   * real `PROMPT_ENVELOPE` and clear the edited flag, so `collect()` emits '' (= "use built-in").
   * Fills the field only — the user must still Save (matches the form's apply-on-save contract).
   */
  private resetEnvelope(): void {
    this.q<HTMLTextAreaElement>('#envelope').value = PROMPT_ENVELOPE;
    this._envelopeEdited = false;
    this.markDirty();
    this.setStatus('Envelope reset — Save settings to apply.');
  }

  private q<T extends Element>(sel: string): T {
    const el = this.root.querySelector<T>(sel);
    if (!el) throw new Error(`settings-form: missing ${sel}`);
    return el;
  }

  private relay(sel: string, event: string): void {
    this.q<HTMLButtonElement>(sel).addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent(event, { bubbles: true, composed: true }));
    });
  }

  private collect(): SettingsFormValue {
    // Stash the visible field first; a locked field never overwrites, so the
    // stored (env-superseded) Gemini key is echoed back unchanged.
    this.commitKeyField();
    const server = this.readServerFields();
    return {
      provider: this._provider,
      apiKey: this._keys.gemini,
      openaiApiKey: this._keys.openai,
      anthropicApiKey: this._keys.anthropic,
      targetLang: this.q<HTMLSelectElement>('#target').value,
      outputFormat: this.q<HTMLTextAreaElement>('#tpl').value,
      // The prefilled built-in envelope is emitted as '' (use built-in) unless it's a real override.
      promptEnvelope: this._envelopeEdited ? this.q<HTMLTextAreaElement>('#envelope').value : '',
      cacheEnabled: this.q<HTMLInputElement>('#cache').checked,
      saveHistory: this.q<HTMLInputElement>('#history').checked,
      doubleClickLookup: this.q<HTMLInputElement>('#dblclick-lookup').checked,
      highlightSavedWords: this.q<HTMLInputElement>('#highlight-saved').checked,
      theme: this.getThemePref(),
      glossMode: this.q<HTMLInputElement>('#gloss-mode').checked,
      customServerUrl: normalizeCustomServerUrl(server.url) ?? '',
      customServerToken: server.token,
    };
  }

  set value(v: SettingsFormValue) {
    if (!this.shadowRoot) {
      // Shadow not yet built — defer until connectedCallback flushes _pendingValue.
      this._pendingValue = v;
      return;
    }
    // Settings saved before the provider field existed lack provider/openaiApiKey.
    this._provider = v.provider ?? 'gemini';
    this._keys = {
      gemini: v.apiKey,
      openai: v.openaiApiKey ?? '',
      anthropic: v.anthropicApiKey ?? '',
      custom: '',
    };
    this.q<HTMLSelectElement>('#provider').value = this._provider;
    this.q<HTMLSelectElement>('#target').value = v.targetLang;
    this.q<HTMLTextAreaElement>('#tpl').value = v.outputFormat;
    // Prefill-from-reality: an empty override shows the built-in envelope for editing but stays ''
    // on save; a supplied (legacy custom) override is shown verbatim and counts as edited.
    const hasOverride = (v.promptEnvelope ?? '') !== '';
    this.q<HTMLTextAreaElement>('#envelope').value = hasOverride
      ? v.promptEnvelope
      : PROMPT_ENVELOPE;
    this._envelopeEdited = hasOverride;
    this._serverUrl = v.customServerUrl ?? '';
    this._serverToken = v.customServerToken ?? '';
    if (this._devUnlocked) this.renderServerFields();
    this.q<HTMLInputElement>('#cache').checked = v.cacheEnabled;
    this.q<HTMLInputElement>('#history').checked = v.saveHistory;
    this.q<HTMLInputElement>('#dblclick-lookup').checked = v.doubleClickLookup ?? false;
    this.q<HTMLInputElement>('#highlight-saved').checked = v.highlightSavedWords;
    this.q<HTMLInputElement>('#gloss-mode').checked = v.glossMode === true;
    this.setThemePref(v.theme);
    // Render the key row for the (possibly changed) provider + lock state.
    this.syncKeyField();
    this.clearDirty();
    this.renderHealthRows();
  }
}
