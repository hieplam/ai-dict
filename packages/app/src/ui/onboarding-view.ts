import { adoptStyles } from './styles/adopt';
import { BASE_VARS, THEME_CSS, BRAND_MARK_SVG, ICON_SHIELD } from './styles/tokens';
import { normalize, hintFor } from '../domain/key-hygiene';
import type { Provider } from '../domain/types';

// Shared verbatim with C5's key-hygiene.ts PROVIDER_LABEL table (design spec §2.3/§3.6) — defined
// locally so this card has zero dependency on C5 landing first. If C5 lands later and imports this
// same table from key-hygiene.ts instead, keep the two textually identical.
const PROVIDER_LABEL: Record<Provider, string> = {
  gemini: 'Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  custom: 'Custom server',
};

interface ProviderInfo {
  /** Short label for the segmented-control button (kept to one word so 3 fit one row). */
  segLabel: string;
  /** Only Gemini shows the "Free" badge — it remains the product's free-tier default (scope fence). */
  free: boolean;
  getKeyUrl: string;
  getKeyLabel: string;
  placeholder: string;
  /** The step's descriptive sub-line, provider-specific. */
  stepSub: string;
}

const PROVIDER_INFO: Record<Provider, ProviderInfo> = {
  gemini: {
    segLabel: 'Gemini',
    free: true,
    getKeyUrl: 'https://aistudio.google.com/apikey',
    getKeyLabel: 'Get a free API key',
    placeholder: 'Paste your key (AIza…)',
    stepSub:
      'Free from Google AI Studio, about a minute to create. Paste it below to activate the extension.',
  },
  openai: {
    segLabel: 'OpenAI',
    free: false,
    getKeyUrl: 'https://platform.openai.com/api-keys',
    getKeyLabel: 'Get an API key',
    placeholder: 'Paste your key (sk-…)',
    stepSub:
      'From your OpenAI account (requires billing set up). Paste it below to activate the extension.',
  },
  anthropic: {
    segLabel: 'Claude',
    free: false,
    getKeyUrl: 'https://console.anthropic.com/settings/keys',
    getKeyLabel: 'Get an API key',
    placeholder: 'Paste your key (sk-ant-…)',
    stepSub:
      'From your Anthropic console (requires billing set up). Paste it below to activate the extension.',
  },
  // The custom provider is set up in the options page (task S4); onboarding never offers it.
  custom: {
    segLabel: 'Custom',
    free: false,
    getKeyUrl: '',
    getKeyLabel: '',
    placeholder: 'Access token',
    stepSub: 'Enter the server URL and the access token in Settings.',
  },
};

// Back-compat named export — same value as before (Gemini's URL); existing consumer:
// onboarding-view.test.ts's "points the reader at a free key" test.
export const GET_KEY_URL = PROVIDER_INFO.gemini.getKeyUrl;

/** What the onboarding screen collects: just enough to make the extension usable. */
export interface OnboardingValue {
  provider: Provider;
  apiKey: string;
  targetLang: string;
}

// ICON_SHIELD is the canonical §5.10 footer glyph from tokens.ts.
// Small "opens in a new tab" arrow, paired with the Google AI Studio link.
const ICON_EXTERNAL =
  '<svg class="ext" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-3"/><path d="M9.5 2.5H13.5V6.5"/><path d="M13.5 2.5 7.5 8.5"/></svg>';

// The first-run screen the options page shows until a key exists. It is the same Paperlight
// surface as the rest of the UI (3px spruce→clay accent strip, warm glow, --ad-* tokens) and is
// fully responsive: one centred column that reflows from a wide tab down to a narrow window, the
// key row wrapping rather than overflowing. The single blocking step is the API key — language has
// a sensible default — so the checklist shows what is already done (language) and what is still
// missing (the key), and the progress count moves the moment a key is pasted.
const CSS = `:host{${BASE_VARS};display:block;min-height:100vh;box-sizing:border-box;font:var(--adp-text-body)/var(--adp-leading-body) var(--adp-font-sans);color:var(--ad-ink);background:var(--ad-glow),var(--ad-surface);color-scheme:light}
${THEME_CSS}
*{box-sizing:border-box}
::selection{background:var(--ad-selection)}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.accent{height:3px;background:linear-gradient(90deg,var(--ad-accent),var(--ad-warm) 92%)}
header{display:flex;align-items:center;gap:8px;max-width:560px;margin:0 auto;padding:14px clamp(16px,5vw,22px) 6px}
.brand{display:inline-flex;align-items:center;gap:8px;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-bold);letter-spacing:var(--adp-tracking-label);color:var(--ad-accent-ink)}
.brand .mark{width:22px;height:22px;flex:none}
main{max-width:560px;margin:0 auto;padding:6px clamp(16px,5vw,22px) 30px}
.hero{text-align:center;padding:10px 0 4px}
.mark.hero-mark{width:46px;height:46px;margin:0 auto 6px;display:block}
h1.title{font-family:var(--adp-font-serif);font-size:clamp(1.7rem,1.4rem + 1.4vw,2.1rem);line-height:1.12;letter-spacing:var(--adp-tracking-head);margin:.1em 0 .3em;color:var(--ad-ink);text-wrap:balance}
.lead{margin:0 auto;max-width:46ch;font-size:14.5px;line-height:1.6;color:var(--ad-ink-soft);text-wrap:pretty}
.demo{margin:20px 0 0;border:1px solid var(--ad-line);border-radius:14px;padding:14px clamp(14px,4vw,20px)}
.demo-h{margin:0 0 8px;font-size:var(--adp-text-2xs);font-weight:var(--adp-weight-bold);letter-spacing:var(--adp-tracking-label);text-transform:uppercase;color:var(--ad-ink-faint)}
.demo-anim{position:relative;margin:0;font-size:14.5px;line-height:1.7;color:var(--ad-ink-soft)}
.demo-word{position:relative;color:var(--ad-ink);font-weight:var(--adp-weight-semi)}
.demo-word::before{content:"";position:absolute;inset:-1px -3px;border-radius:3px;background:var(--ad-selection);transform:scaleX(0);transform-origin:left center;animation:demo-select 4.4s var(--adp-ease) infinite}
.demo-pill{position:relative;display:inline-flex;align-items:center;gap:5px;margin-left:6px;padding:4px 10px 4px 7px;border:1px solid var(--ad-line-strong);border-radius:var(--adp-radius-pill);background:var(--ad-surface);box-shadow:var(--ad-shadow-trigger);font:var(--adp-weight-semi) var(--adp-text-2xs)/1 var(--adp-font-sans);color:var(--ad-ink);opacity:0;transform:translateY(2px) scale(.92);animation:demo-pill 4.4s var(--adp-ease) infinite}
.demo-pill .demo-mark{width:12px;height:12px;flex:none}
@keyframes demo-select{0%,8%{transform:scaleX(0)}26%,72%{transform:scaleX(1)}90%,100%{transform:scaleX(0)}}
@keyframes demo-pill{0%,26%{opacity:0;transform:translateY(2px) scale(.92)}38%,64%{opacity:1;transform:translateY(0) scale(1)}84%,100%{opacity:0;transform:translateY(2px) scale(.92)}}
@media (prefers-reduced-motion:reduce){
.demo-anim{display:none}
.demo-steps.sr-only{position:static;width:auto;height:auto;padding:0;margin:0;overflow:visible;clip:auto;white-space:normal;list-style:decimal;padding-left:20px;color:var(--ad-ink-soft);font-size:14.5px;line-height:1.7}
.demo-steps.sr-only li{padding:2px 0}
.demo-word::before,.demo-pill{animation:none}
}
.panel{margin:20px 0 0;border:1px solid var(--ad-line);border-radius:14px;padding:6px clamp(14px,4vw,20px) 18px;background:var(--ad-surface-raised)}
.panel-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:14px 0 4px;border-bottom:1px solid var(--ad-line)}
.panel-h{margin:0;font-size:var(--adp-text-body);font-weight:var(--adp-weight-bold);color:var(--ad-ink)}
.progress{margin:0;font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi);color:var(--ad-accent-ink)}
.steps{list-style:none;margin:0;padding:0}
.step{display:flex;gap:13px;padding:16px 0;border-bottom:1px solid var(--ad-line)}
.step:last-child{border-bottom:0;padding-bottom:6px}
.dot{width:21px;height:21px;border-radius:50%;flex:none;margin-top:1px;border:2px solid var(--ad-line-strong);position:relative;background:var(--ad-surface);transition:background var(--adp-dur-fast) var(--adp-ease),border-color var(--adp-dur-fast) var(--adp-ease)}
.step.done .dot{background:var(--ad-accent);border-color:var(--ad-accent)}
.step.done .dot::after{content:"";position:absolute;left:6px;top:2.5px;width:4px;height:9px;border:solid var(--ad-on-accent);border-width:0 2px 2px 0;transform:rotate(45deg)}
.step-body{flex:1 1 auto;min-width:0}
.step-title{margin:0;font-size:14.5px;font-weight:var(--adp-weight-semi);color:var(--ad-ink)}
.step-sub{margin:2px 0 0;font-size:var(--adp-text-sm);line-height:1.5;color:var(--ad-ink-soft)}
select{font:inherit;margin-top:10px;width:100%;max-width:240px;padding:9px 11px;border:1px solid var(--ad-line-strong);border-radius:10px;background:var(--ad-surface);color:var(--ad-ink)}
.getkey{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi);color:var(--ad-accent-ink);text-decoration:underline;text-underline-offset:2px}
.getkey:hover{text-decoration:none}
.getkey:focus-visible{outline:2px solid var(--ad-accent);outline-offset:3px;border-radius:4px}
.getkey .ext{width:14px;height:14px;flex:none}
.seg{display:inline-flex;flex-wrap:wrap;background:var(--ad-surface-sunken);border:1px solid var(--ad-line);border-radius:10px;padding:3px;gap:2px;margin-top:10px}
.seg button{appearance:none;border:0;cursor:pointer;font:inherit;font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi);color:var(--ad-ink-soft);background:transparent;padding:7px 14px;border-radius:8px;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;transition:background var(--adp-dur-fast) var(--adp-ease),color var(--adp-dur-fast) var(--adp-ease)}
.seg button[aria-pressed='true']{background:var(--ad-accent);color:var(--ad-on-accent)}
.seg button:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
.seg button:disabled{cursor:not-allowed;opacity:.6}
.seg .free-badge{padding:1px 7px;border-radius:999px;font-size:var(--adp-text-2xs);font-weight:var(--adp-weight-bold);background:var(--ad-accent-soft);color:var(--ad-accent-ink)}
.seg button[aria-pressed='true'] .free-badge{background:var(--ad-on-accent);color:var(--ad-accent-ink)}
@media (prefers-reduced-motion:reduce){.seg button{transition:none}}
.keyrow{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch;margin-top:11px}
.keyrow input{flex:1 1 200px;min-width:0;font:inherit;padding:10px 12px;border:1px solid var(--ad-line-strong);border-radius:10px;background:var(--ad-surface);color:var(--ad-ink)}
input:focus,select:focus{outline:2px solid var(--ad-accent);outline-offset:1px;border-color:transparent}
#reveal{font:inherit;font-weight:var(--adp-weight-semi);font-size:var(--adp-text-sm);padding:9px 14px;border-radius:10px;cursor:pointer;border:1px solid var(--ad-line-strong);background:var(--ad-surface);color:var(--ad-ink)}
#reveal:hover{background:var(--ad-surface-raised)}
#reveal:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
#key-help{margin:8px 0 0;font-size:var(--adp-text-xs);color:var(--ad-ink-soft)}
#key-hint{margin:8px 0 0;padding:8px 11px;border-radius:8px;border-left:3px solid var(--ad-accent);background:var(--ad-accent-soft);color:var(--ad-ink);font-size:var(--adp-text-xs);font-weight:var(--adp-weight-semi)}
.actions{margin-top:18px}
button.primary{font:inherit;font-weight:var(--adp-weight-semi);font-size:14px;width:100%;padding:12px 18px;border-radius:11px;cursor:pointer;border:1px solid transparent;background:var(--ad-accent);color:var(--ad-on-accent)}
button.primary:hover{filter:brightness(1.06)}
button.primary:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
button.secondary{font:inherit;font-weight:var(--adp-weight-semi);font-size:14px;width:100%;margin-top:8px;padding:11px 18px;border-radius:11px;cursor:pointer;border:1px solid var(--ad-line-strong);background:var(--ad-surface);color:var(--ad-ink)}
button.secondary:hover{background:var(--ad-surface-raised)}
button.secondary:focus-visible{outline:2px solid var(--ad-accent);outline-offset:2px}
#status{margin:13px 0 0;padding:9px 12px;border-radius:8px;border-left:3px solid var(--ad-accent);background:var(--ad-surface-sunken);color:var(--ad-ink);font-size:var(--adp-text-sm);font-weight:var(--adp-weight-semi)}
#status.error{border-left-color:var(--ad-error);color:var(--ad-error)}
footer{display:flex;align-items:center;gap:6px;max-width:560px;margin:0 auto;padding:6px clamp(16px,5vw,22px) 20px;font-size:var(--adp-text-2xs);color:var(--ad-ink-faint)}
footer svg{width:13px;height:13px;flex:none}
[hidden]{display:none}`;

const MARKUP = `<div class="accent" aria-hidden="true"></div>
<header><span class="brand">${BRAND_MARK_SVG}<span>AI Dictionary</span></span></header>
<form novalidate>
  <main>
    <div class="hero">
      ${BRAND_MARK_SVG.replace('class="mark"', 'class="mark hero-mark"')}
      <h1 class="title">Welcome to AI Dictionary</h1>
      <p class="lead">Look up any English word right where you're reading, translated into your language, powered by your own AI key — free with Google Gemini by default, or bring your OpenAI or Anthropic key. Nothing leaves your device but the word you choose.</p>
    </div>
    <section class="demo" aria-labelledby="demo-h">
      <h2 class="demo-h" id="demo-h">See it in action</h2>
      <p class="demo-anim" aria-hidden="true">
        Select a word — like <span class="demo-word">wanderlust</span
        ><span class="demo-pill"
          >${BRAND_MARK_SVG.replace('class="mark"', 'class="mark demo-mark"')}<span class="label"
            >Define</span
          ></span
        >
        — and a definition appears.
      </p>
      <ol class="demo-steps sr-only">
        <li>Select a word while reading.</li>
        <li>Tap the &quot;Define&quot; button that appears.</li>
        <li>See the definition instantly.</li>
      </ol>
    </section>
    <section class="panel" aria-labelledby="setup-h">
      <div class="panel-head">
        <h2 class="panel-h" id="setup-h">Finish setup</h2>
        <p class="progress" id="progress"></p>
      </div>
      <ol class="steps">
        <li class="step done" id="step-lang">
          <span class="dot"></span>
          <div class="step-body">
            <p class="step-title">Reading language</p>
            <p class="step-sub">Definitions are translated into this language. Change it anytime.</p>
            <label class="sr-only" for="target">Reading language</label>
            <select id="target"><option value="vi">Vietnamese</option><option value="en">English</option></select>
          </div>
        </li>
        <li class="step todo" id="step-key">
          <span class="dot"></span>
          <div class="step-body">
            <p class="step-title">Add your API key</p>
            <p class="step-sub" id="step-sub">Free from Google AI Studio, about a minute to create. Paste it below to activate the extension.</p>
            <div class="seg" id="provider" role="group" aria-label="Choose your AI provider">
              <button type="button" data-provider="gemini" aria-pressed="true" aria-label="Gemini (Google)">Gemini<span class="free-badge">Free</span></button>
              <button type="button" data-provider="openai" aria-pressed="false" aria-label="OpenAI">OpenAI</button>
              <button type="button" data-provider="anthropic" aria-pressed="false" aria-label="Anthropic (Claude)">Claude</button>
            </div>
            <a class="getkey" id="getkey" href="${GET_KEY_URL}" target="_blank" rel="noopener noreferrer"><span id="getkey-label">Get a free API key</span>${ICON_EXTERNAL}</a>
            <div class="keyrow">
              <input id="key" type="password" autocomplete="off" placeholder="Paste your key (AIza…)" aria-label="Gemini API key" aria-describedby="key-help" />
              <button type="button" id="reveal" aria-label="Reveal API key">Show</button>
            </div>
            <p id="key-help">Stored locally on this device only.</p>
            <p id="key-hint" aria-live="polite" hidden></p>
          </div>
        </li>
      </ol>
      <div class="actions">
        <button type="submit" id="activate" class="primary">Save &amp; activate</button>
        <button
          type="button"
          id="save-anyway"
          class="secondary"
          hidden
          aria-label="Save your key without testing the connection"
        >
          Save anyway
        </button>
      </div>
      <p id="status" role="status" aria-live="polite" hidden></p>
    </section>
  </main>
</form>
<footer>${ICON_SHIELD}<span>Stays on your device</span></footer>`;

export class OnboardingView extends HTMLElement {
  private root!: ShadowRoot;
  private _pendingValue: OnboardingValue | null = null;
  // C2: guards "exactly one connection.test call per explicit click" — true from the moment
  // either button is pressed until the composition root calls setBusy(false) on a failure (a
  // pass never calls it back; the view is torn down when settings-form replaces it).
  private _busy = false;
  private _provider: Provider = 'gemini';
  // Mirrors settings-form's per-provider stash (settings-form.ts:235) so switching the segmented
  // control back and forth never silently discards a key typed for a provider not currently shown.
  private _keys: Record<Provider, string> = { gemini: '', openai: '', anthropic: '', custom: '' };

  connectedCallback(): void {
    if (this.shadowRoot) return;
    this.root = this.attachShadow({ mode: 'open' });
    adoptStyles(this.root, CSS);
    this.root.innerHTML = MARKUP; // s4: static-template — own fixed template (MARKUP const above), no model content

    const key = this.q<HTMLInputElement>('#key');
    this.q<HTMLButtonElement>('#reveal').addEventListener('click', () => {
      const reveal = this.q<HTMLButtonElement>('#reveal');
      key.type = key.type === 'password' ? 'text' : 'password';
      reveal.setAttribute('aria-label', key.type === 'text' ? 'Hide API key' : 'Reveal API key');
    });
    // Live progress: the moment a key is present, step 2 flips to done and the count moves.
    key.addEventListener('input', () => {
      this.refreshProgress();
      this.refreshKeyHint();
    });

    this.q<HTMLFormElement>('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.submit();
    });
    this.q<HTMLButtonElement>('#save-anyway').addEventListener('click', () => this.submitAnyway());

    this.q<HTMLElement>('#provider').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-provider]');
      if (!btn || this._busy) return;
      this.commitKeyField();
      this._provider = btn.dataset['provider'] as Provider;
      this.syncProviderRow();
      this.refreshProgress();
      this.refreshKeyHint();
    });

    if (this._pendingValue !== null) {
      this.value = this._pendingValue;
      this._pendingValue = null;
    }
    this.syncProviderRow();
    this.refreshProgress();
    this.refreshKeyHint();
    // Arrivals from the no-key card should land directly on the one thing they must do.
    key.focus();
  }

  /** Stash the visible key into the currently-selected provider's slot, mirroring settings-form's
   * commitKeyField() (settings-form.ts:436-438) — called before switching providers or submitting. */
  private commitKeyField(): void {
    this._keys[this._provider] = this.q<HTMLInputElement>('#key').value;
  }

  /** Re-render the picker row for `_provider`: pressed segment, get-key link, key placeholder/
   * aria-label/step copy, and restore whatever was previously typed for this provider (if
   * anything). Mirrors settings-form's syncKeyField() (settings-form.ts:456-486) for the
   * analogous onboarding surface. */
  private syncProviderRow(): void {
    const info = PROVIDER_INFO[this._provider];
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>(
      '#provider button[data-provider]',
    )) {
      btn.setAttribute('aria-pressed', String(btn.dataset['provider'] === this._provider));
    }
    this.q<HTMLElement>('#step-sub').textContent = info.stepSub;
    const link = this.q<HTMLAnchorElement>('#getkey');
    link.href = info.getKeyUrl;
    this.q<HTMLElement>('#getkey-label').textContent = info.getKeyLabel;
    const key = this.q<HTMLInputElement>('#key');
    key.placeholder = info.placeholder;
    key.setAttribute('aria-label', `${PROVIDER_LABEL[this._provider]} API key`);
    key.value = this._keys[this._provider];
  }

  /** Validate then emit `save` so the host (options page) can persist + test + advance. */
  private submit(): void {
    this.activate('save');
  }

  /**
   * C2: the "Save anyway" escape hatch — validated identically to submit(), but emits a
   * distinct event so the host knows to skip connection.test entirely (a deliberate bypass,
   * not a retry) and persist with a "not verified" status instead. Only ever visible after a
   * NETWORK-class connection.test failure (host-controlled via showSaveAnyway).
   */
  private submitAnyway(): void {
    this.activate('save-anyway');
  }

  /**
   * Shared by both activate paths: honour the busy guard, trim + validate the key (surfacing the
   * same inline error on empty), flip to busy, and emit the given event. The only difference
   * between "Save & activate" and "Save anyway" is which event name the host listens for.
   */
  private activate(type: 'save' | 'save-anyway'): void {
    if (this._busy) return;
    this.commitKeyField();
    const apiKey = normalize(this._keys[this._provider]);
    if (apiKey.length === 0) {
      this.setStatus(
        `Paste your ${PROVIDER_LABEL[this._provider]} API key to activate the extension.`,
        'error',
      );
      this.q<HTMLInputElement>('#key').focus();
      return;
    }
    this.setBusy(true);
    this.dispatchEvent(
      new CustomEvent<OnboardingValue>(type, {
        detail: {
          provider: this._provider,
          apiKey,
          targetLang: this.q<HTMLSelectElement>('#target').value,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /**
   * C2: reflect an in-flight connection.test (or the save-anyway persist) in the UI — disables
   * both buttons (defense-in-depth alongside the _busy guard) and relabels Save & activate.
   * Turning busy ON also hides any stale "Save anyway" from a previous failed attempt.
   */
  setBusy(busy: boolean): void {
    this._busy = busy;
    const activate = this.q<HTMLButtonElement>('#activate');
    activate.disabled = busy;
    activate.textContent = busy ? 'Activating…' : 'Save & activate';
    this.q<HTMLButtonElement>('#save-anyway').disabled = busy;
    if (busy) this.showSaveAnyway(false);
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>(
      '#provider button[data-provider]',
    )) {
      btn.disabled = busy;
    }
  }

  /** C2: show/hide the escape hatch. The host decides when (NETWORK-class failures only). */
  showSaveAnyway(show: boolean): void {
    this.q<HTMLButtonElement>('#save-anyway').hidden = !show;
  }

  /** Reflect what is done vs. still missing: language is always ready, the key is the gate. */
  private refreshProgress(): void {
    const hasKey = this.q<HTMLInputElement>('#key').value.trim().length > 0;
    const stepKey = this.q<HTMLElement>('#step-key');
    stepKey.classList.toggle('done', hasKey);
    stepKey.classList.toggle('todo', !hasKey);
    const done = 1 + (hasKey ? 1 : 0);
    this.q<HTMLElement>('#progress').textContent = hasKey
      ? '2 of 2 — activate to finish'
      : `${done} of 2 ready`;
  }

  /** C5: live, non-blocking hint when a pasted key looks like a different provider's or is
   * implausibly short/malformed — never blocks activation (roadmap C5 scope fence). */
  private refreshKeyHint(): void {
    const hint = hintFor(this._provider, normalize(this.q<HTMLInputElement>('#key').value));
    const el = this.q<HTMLElement>('#key-hint');
    el.textContent = hint?.message ?? '';
    el.hidden = hint === null;
  }

  /** Surface save/persist outcomes inline (mirrors settings-form). Empty text hides the line. */
  setStatus(text: string, tone: 'ok' | 'error' = 'ok'): void {
    const status = this.q<HTMLElement>('#status');
    status.textContent = text;
    status.hidden = text.length === 0;
    status.classList.toggle('error', tone === 'error');
  }

  set value(v: OnboardingValue) {
    if (!this.shadowRoot) {
      this._pendingValue = v;
      return;
    }
    this.q<HTMLSelectElement>('#target').value = v.targetLang;
    // back-compat: a caller that never set provider (pre-C4 shape) defaults to Gemini.
    this._provider = v.provider ?? 'gemini';
    this._keys = { gemini: '', openai: '', anthropic: '', custom: '' };
    this._keys[this._provider] = v.apiKey;
    this.syncProviderRow();
    this.refreshProgress();
    this.refreshKeyHint();
  }

  private q<T extends Element>(sel: string): T {
    const el = this.root.querySelector<T>(sel);
    if (!el) throw new Error(`onboarding-view: missing ${sel}`);
    return el;
  }
}
