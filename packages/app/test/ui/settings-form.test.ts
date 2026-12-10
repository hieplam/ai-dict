import { describe, it, expect, vi, beforeAll } from 'vitest';
import { axeViolations } from './a11y';
import {
  SettingsForm,
  ENV_KEY_NOTICE,
  type SettingsFormValue,
  type BackupImportRequest,
} from '../../src/ui/settings-form';
import { registerSettingsForm } from '../../src/ui/register';
import { DEFAULT_OUTPUT_FORMAT, PROMPT_ENVELOPE } from '../../src/domain/default-template';

beforeAll(() => {
  registerSettingsForm();
  // happy-dom does not implement window.confirm; stub it so vi.spyOn can wrap it.
  if (typeof window.confirm !== 'function') {
    (window as unknown as Record<string, unknown>).confirm = () => false;
  }
});

function mountForm(): SettingsForm {
  const el = document.createElement('settings-form') as SettingsForm;
  document.body.append(el);
  return el;
}

describe('<settings-form>', () => {
  it('masks the API key and toggles reveal', () => {
    const el = mountForm();
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    expect(key.type).toBe('password');
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reveal')!.click();
    expect(key.type).toBe('text');
  });

  it('emits "save" with the collected form value', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector<HTMLInputElement>('#key')!.value = 'AIza-test';
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured).toMatchObject({
      apiKey: 'AIza-test',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
    });
  });

  it('emits the seven action events', () => {
    const el = mountForm();
    const events = [
      'clear-cache',
      'clear-history',
      'test-connection',
      'export-history',
      'export-anki-tsv',
      'export-anki-csv',
      'export-anki-md',
    ] as const;
    const captured = new Map<string, Event>();
    const spies = Object.fromEntries(
      events.map((n) => [
        n,
        vi.fn((e: Event) => {
          captured.set(n, e);
        }),
      ]),
    );
    for (const n of events) el.addEventListener(n, spies[n]!);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#clear-cache')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#clear-history')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#test')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#export')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#export-anki-tsv')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#export-anki-csv')!.click();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#export-anki-md')!.click();
    for (const n of events) {
      expect(spies[n]!).toHaveBeenCalledOnce();
      // Assert the frozen cross-bundle event-name contract.
      expect(captured.get(n)!.type).toBe(n);
    }
  });

  it('setStatus shows the message text and reveals the status line', () => {
    const el = mountForm();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    expect(status.hidden).toBe(true); // hidden until something to say
    el.setStatus('Settings saved');
    expect(status.hidden).toBe(false);
    expect(status.textContent).toBe('Settings saved');
    // Announced to assistive tech as a polite live region.
    expect(status.getAttribute('role')).toBe('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
  });

  it('setStatus with the error tone marks the status as an error', () => {
    const el = mountForm();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    el.setStatus('Connection failed', 'error');
    expect(status.textContent).toBe('Connection failed');
    expect(status.classList.contains('error')).toBe(true);
  });

  it('setStatus clears the error tone when a success message follows', () => {
    const el = mountForm();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    el.setStatus('Connection failed', 'error');
    el.setStatus('Connection OK');
    expect(status.classList.contains('error')).toBe(false);
    expect(status.textContent).toBe('Connection OK');
  });

  it('setStatus with empty text hides the status line', () => {
    const el = mountForm();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    el.setStatus('Saved');
    el.setStatus('');
    expect(status.hidden).toBe(true);
    expect(status.textContent).toBe('');
  });

  it('reveal toggles back to password on second click', () => {
    const el = mountForm();
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reveal')!.click(); // → text
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reveal')!.click(); // → password
    expect(key.type).toBe('password');
  });

  it('reveal button updates aria-label to reflect current state', () => {
    const el = mountForm();
    const revealBtn = el.shadowRoot!.querySelector<HTMLButtonElement>('#reveal')!;
    expect(revealBtn.getAttribute('aria-label')).toBe('Reveal API key');
    revealBtn.click(); // now revealed
    expect(revealBtn.getAttribute('aria-label')).toBe('Hide API key');
    revealBtn.click(); // back to hidden
    expect(revealBtn.getAttribute('aria-label')).toBe('Reveal API key');
  });

  it('value setter before connect defers hydration until connectedCallback', () => {
    const el = document.createElement('settings-form') as SettingsForm;
    // Set value before appending to DOM (no shadowRoot yet) — must not throw
    el.value = {
      provider: 'gemini',
      apiKey: 'deferred-key',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'en',
      outputFormat: 'P',
      cacheEnabled: false,
      saveHistory: false,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    document.body.append(el); // connectedCallback flushes pending value
    expect(el.shadowRoot!.querySelector<HTMLInputElement>('#key')!.value).toBe('deferred-key');
    expect(el.shadowRoot!.querySelector<HTMLSelectElement>('#target')!.value).toBe('en');
  });

  it('seven action events cross shadow boundary (composed: true)', () => {
    const el = mountForm();
    const actionMap = [
      ['clear-cache', '#clear-cache'],
      ['clear-history', '#clear-history'],
      ['test-connection', '#test'],
      ['export-history', '#export'],
      ['export-anki-tsv', '#export-anki-tsv'],
      ['export-anki-csv', '#export-anki-csv'],
      ['export-anki-md', '#export-anki-md'],
    ] as const;
    const captured: Map<string, CustomEvent> = new Map();
    const handlers: Map<string, EventListener> = new Map();

    for (const [name] of actionMap) {
      const h: EventListener = (e) => {
        captured.set(name, e as CustomEvent);
      };
      handlers.set(name, h);
      document.body.addEventListener(name, h);
    }

    for (const [, sel] of actionMap) {
      el.shadowRoot!.querySelector<HTMLButtonElement>(sel)!.click();
    }

    for (const [name] of actionMap) {
      document.body.removeEventListener(name, handlers.get(name)!);
      const evt = captured.get(name);
      expect(evt, `${name} must reach document.body`).toBeDefined();
      expect(evt!.composed, `${name} must be composed:true`).toBe(true);
    }
  });

  it('"save" event crosses shadow boundary (composed: true)', () => {
    const el = mountForm();
    let capturedEvent: CustomEvent | null = null;
    const handler: EventListener = (e) => {
      capturedEvent = e as CustomEvent;
    };
    // Trigger submit on the shadow-internal <form>; composed:true on the
    // custom 'save' event is what allows it to reach this ancestor listener.
    document.body.addEventListener('save', handler);
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    document.body.removeEventListener('save', handler);
    expect(capturedEvent).not.toBeNull();
    // Verify the dispatched custom event carries composed:true so a change to
    // {composed:false} in the implementation would make this assertion red.
    expect(capturedEvent!.composed).toBe(true);
  });

  it('does not re-initialize shadow on second connectedCallback', () => {
    const el = mountForm();
    document.body.removeChild(el);
    document.body.append(el);
    expect(el.shadowRoot!.querySelectorAll('form').length).toBe(1);
  });

  it('has no axe violations', async () => {
    const el = mountForm();
    expect(await axeViolations(el)).toEqual([]);
  });

  it('glossModeAvailable defaults to false — the Compact gloss row stays hidden (A5)', () => {
    const el = mountForm();
    const row = el.shadowRoot!.querySelector<HTMLElement>('#gloss-mode-row')!;
    expect(row.hidden).toBe(true);
  });

  it('glossModeAvailable = true un-hides the Compact gloss row (A5)', () => {
    const el = mountForm();
    (el as unknown as { glossModeAvailable: boolean }).glossModeAvailable = true;
    const row = el.shadowRoot!.querySelector<HTMLElement>('#gloss-mode-row')!;
    expect(row.hidden).toBe(false);
  });

  it('a hidden gloss-mode row never silently resets a previously-true stored glossMode value (A5)', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
      glossMode: true,
    };
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured?.glossMode).toBe(true);
  });

  it('toggling the visible Compact gloss checkbox is reflected in the submitted save detail (A5)', () => {
    const el = mountForm();
    (el as unknown as { glossModeAvailable: boolean }).glossModeAvailable = true;
    el.shadowRoot!.querySelector<HTMLInputElement>('#gloss-mode')!.checked = true;
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured?.glossMode).toBe(true);
  });

  it('glossModeAvailable set BEFORE the element is connected does not throw and un-hides the row on connect (A5 regression)', () => {
    const el = document.createElement('settings-form') as SettingsForm;
    expect(() => {
      (el as unknown as { glossModeAvailable: boolean }).glossModeAvailable = true;
    }).not.toThrow();
    document.body.append(el); // connectedCallback builds the shadow + must apply the pending flag
    const row = el.shadowRoot!.querySelector<HTMLElement>('#gloss-mode-row')!;
    expect(row.hidden).toBe(false);
  });
});

describe('<settings-form> restore default prompt', () => {
  it('restores the default after confirm when the field was customized', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'my custom prompt',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reset-tpl')!.click();
    const tpl = el.shadowRoot!.querySelector<HTMLTextAreaElement>('#tpl')!;
    expect(tpl.value).toBe(DEFAULT_OUTPUT_FORMAT);
    expect(confirmSpy).toHaveBeenCalledOnce();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    expect(status.textContent).toBe('Card format restored — Save settings to apply.');
    confirmSpy.mockRestore();
  });

  it('leaves the template unchanged when the confirm is cancelled', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'my custom prompt',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reset-tpl')!.click();
    const tpl = el.shadowRoot!.querySelector<HTMLTextAreaElement>('#tpl')!;
    expect(tpl.value).toBe('my custom prompt');
    expect(confirmSpy).toHaveBeenCalledOnce();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    expect(status.hidden).toBe(true); // no status on user cancel
    confirmSpy.mockRestore();
  });

  it('does not prompt when the template already equals the default', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: DEFAULT_OUTPUT_FORMAT,
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    const confirmSpy = vi.spyOn(window, 'confirm');
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reset-tpl')!.click();
    expect(confirmSpy).not.toHaveBeenCalled();
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    expect(status.textContent).toBe('Card format is already the default.');
    confirmSpy.mockRestore();
  });
});

describe('<settings-form> env-key lock', () => {
  it('locks the key field, hides reveal, and marks it read-only when keyFromEnv is set', () => {
    const el = mountForm();
    el.keyFromEnv = true;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    const reveal = el.shadowRoot!.querySelector<HTMLButtonElement>('#reveal')!;
    expect(key.readOnly).toBe(true);
    expect(key.getAttribute('aria-readonly')).toBe('true');
    expect(key.classList.contains('locked')).toBe(true);
    expect(reveal.hidden).toBe(true);
  });

  it('reveals the full env notice on focus and reverts on blur', () => {
    const el = mountForm();
    el.keyFromEnv = true;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    const help = el.shadowRoot!.querySelector<HTMLElement>('#key-help')!;
    const hint = help.textContent;
    expect(hint).not.toBe(ENV_KEY_NOTICE);
    key.dispatchEvent(new Event('focus'));
    expect(help.textContent).toBe(ENV_KEY_NOTICE);
    key.dispatchEvent(new Event('blur'));
    expect(help.textContent).toBe(hint);
  });

  it('preserves the stored key on save so locking never wipes it', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: 'AIza-stored',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    el.keyFromEnv = true;
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.apiKey).toBe('AIza-stored');
  });

  it('does not display the stored key value while locked', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: 'AIza-stored',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    el.keyFromEnv = true;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    expect(key.value).toBe('');
    expect(key.placeholder.length).toBeGreaterThan(0);
  });

  it('keyFromEnv set before connect applies the lock after hydration', () => {
    const el = document.createElement('settings-form') as SettingsForm;
    el.keyFromEnv = true;
    document.body.append(el);
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    expect(key.readOnly).toBe(true);
  });

  it('has no axe violations while locked', async () => {
    const el = mountForm();
    el.keyFromEnv = true;
    expect(await axeViolations(el)).toEqual([]);
  });
});

describe('<settings-form> provider selection', () => {
  function valueWith(over: Partial<SettingsFormValue>): SettingsFormValue {
    return {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
      ...over,
    };
  }

  it('offers Gemini and OpenAI and defaults to Gemini', () => {
    const el = mountForm();
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    expect(select.value).toBe('gemini');
    expect([...select.options].map((o) => o.value)).toEqual(['gemini', 'openai', 'anthropic']);
    expect(el.shadowRoot!.querySelector('#key-label')!.textContent).toBe('Gemini API key');
  });

  it('switching provider swaps the key field label and value without losing either key', () => {
    const el = mountForm();
    el.value = valueWith({ apiKey: 'AIza-g', openaiApiKey: 'sk-o' });
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    expect(key.value).toBe('AIza-g');
    select.value = 'openai';
    select.dispatchEvent(new Event('change'));
    expect(el.shadowRoot!.querySelector('#key-label')!.textContent).toBe('OpenAI API key');
    expect(key.value).toBe('sk-o');
    select.value = 'gemini';
    select.dispatchEvent(new Event('change'));
    expect(key.value).toBe('AIza-g');
  });

  it('edits made before a switch are stashed and emitted on save', () => {
    const el = mountForm();
    el.value = valueWith({});
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    key.value = 'AIza-typed';
    select.value = 'openai';
    select.dispatchEvent(new Event('change'));
    key.value = 'sk-typed';
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured).toMatchObject({
      provider: 'openai',
      apiKey: 'AIza-typed',
      openaiApiKey: 'sk-typed',
    });
  });

  it('hydrating with provider openai renders the OpenAI key', () => {
    const el = mountForm();
    el.value = valueWith({ provider: 'openai', apiKey: 'AIza-g', openaiApiKey: 'sk-o' });
    expect(el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!.value).toBe('openai');
    expect(el.shadowRoot!.querySelector<HTMLInputElement>('#key')!.value).toBe('sk-o');
    expect(el.shadowRoot!.querySelector('#key-label')!.textContent).toBe('OpenAI API key');
  });

  it('env-key lock applies to Gemini only — switching to OpenAI unlocks the field', () => {
    const el = mountForm();
    el.value = valueWith({ apiKey: 'AIza-stored', openaiApiKey: 'sk-o' });
    el.keyFromEnv = true;
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    expect(key.readOnly).toBe(true);
    select.value = 'openai';
    select.dispatchEvent(new Event('change'));
    expect(key.readOnly).toBe(false);
    expect(key.value).toBe('sk-o');
    expect(el.shadowRoot!.querySelector<HTMLElement>('#env-notice')!.hidden).toBe(true);
    // back to gemini → locked again, stored key still echoed on save
    select.value = 'gemini';
    select.dispatchEvent(new Event('change'));
    expect(key.readOnly).toBe(true);
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.apiKey).toBe('AIza-stored');
    expect(captured!.openaiApiKey).toBe('sk-o');
  });

  it('has no axe violations with the provider select present', async () => {
    const el = mountForm();
    expect(await axeViolations(el)).toEqual([]);
  });
});

describe('<settings-form> setup health check — API keys + connection (C9)', () => {
  it('mounts with all three provider rows Missing and their fix buttons visible', () => {
    const el = mountForm();
    for (const p of ['gemini', 'openai', 'anthropic'] as const) {
      expect(el.shadowRoot!.querySelector(`#key-status-${p}-badge`)!.textContent).toBe('Missing');
      expect(el.shadowRoot!.querySelector<HTMLButtonElement>(`#key-status-${p}-fix`)!.hidden).toBe(
        false,
      );
    }
  });

  it('hydrating with a Gemini key marks that row Configured and hides its fix button', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: 'AIza-test',
      openaiApiKey: '',
      anthropicApiKey: '',
      targetLang: 'vi',
      outputFormat: 'T',
      promptEnvelope: '',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    expect(el.shadowRoot!.querySelector('#key-status-gemini-badge')!.textContent).toBe(
      'Configured',
    );
    expect(el.shadowRoot!.querySelector('#key-status-gemini-badge')!.classList.contains('ok')).toBe(
      true,
    );
    expect(el.shadowRoot!.querySelector<HTMLButtonElement>('#key-status-gemini-fix')!.hidden).toBe(
      true,
    );
    expect(el.shadowRoot!.querySelector('#key-status-openai-badge')!.textContent).toBe('Missing');
  });

  it('typing into #key updates the selected provider row live, before Save', () => {
    const el = mountForm();
    el.shadowRoot!.querySelector<HTMLInputElement>('#key')!.value = 'AIza-live';
    el.shadowRoot!.querySelector<HTMLInputElement>('#key')!.dispatchEvent(
      new Event('input', { bubbles: true }),
    );
    expect(el.shadowRoot!.querySelector('#key-status-gemini-badge')!.textContent).toBe(
      'Configured',
    );
  });

  it('the active-provider label follows the provider switch', () => {
    const el = mountForm();
    expect(el.shadowRoot!.querySelector('#health-active-label')!.textContent).toBe(
      'Gemini responds',
    );
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    select.value = 'openai';
    select.dispatchEvent(new Event('change'));
    expect(el.shadowRoot!.querySelector('#health-active-label')!.textContent).toBe(
      'OpenAI responds',
    );
  });

  it('clicking a fix button switches the provider and focuses #key', () => {
    const el = mountForm(); // mountForm() already appends el to document.body
    el.shadowRoot!.querySelector<HTMLButtonElement>('#key-status-openai-fix')!.click();
    expect(el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!.value).toBe('openai');
    // shadowRoot.activeElement (not a ':focus' selector) — happy-dom's ':focus' matcher checks
    // `ownerDocument.activeElement === element`, and per spec ownerDocument.activeElement
    // retargets to the shadow HOST across an open shadow boundary, so ':focus' can never match an
    // element inside a shadow root here. shadowRoot.activeElement reports the true focused
    // descendant and is what actually reflects this component's focus state.
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector('#key'));
  });

  it('an env-locked Gemini key always shows Configured with no fix button', () => {
    const el = mountForm();
    el.keyFromEnv = true;
    expect(el.shadowRoot!.querySelector('#key-status-gemini-badge')!.textContent).toBe(
      'Configured',
    );
    expect(el.shadowRoot!.querySelector<HTMLButtonElement>('#key-status-gemini-fix')!.hidden).toBe(
      true,
    );
  });

  it('the relocated #test button still fires test-connection and still exists', () => {
    const el = mountForm();
    const handler = vi.fn();
    el.addEventListener('test-connection', handler);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#test')!.click();
    expect(handler).toHaveBeenCalledOnce();
  });

  it('has no axe violations with the new section present', async () => {
    const el = mountForm();
    expect(await axeViolations(el)).toEqual([]);
  });
});

describe('<settings-form> setup health check — shortcuts (C9)', () => {
  it('renders no shortcut rows until the shortcuts setter is called', () => {
    const el = mountForm();
    expect(el.shadowRoot!.querySelectorAll('#shortcut-rows .health-row').length).toBe(0);
  });

  it('renders one row per entry with the right Assigned/Not-assigned badge', () => {
    const el = mountForm();
    el.shortcuts = [
      {
        name: 'define-selection',
        description: 'Define the current text selection',
        assigned: false,
      },
      { name: 'dismiss-lookup', description: 'Dismiss the lookup card', assigned: true },
    ];
    const rows = el.shadowRoot!.querySelectorAll('#shortcut-rows .health-row');
    expect(rows.length).toBe(2);
    expect(rows[0]!.querySelector('.health-label')!.textContent).toBe(
      'Define the current text selection',
    );
    expect(rows[0]!.querySelector('.health-badge')!.textContent).toBe('Not assigned');
    expect(rows[0]!.querySelector('.health-badge')!.classList.contains('ok')).toBe(false);
    expect(rows[1]!.querySelector('.health-badge')!.textContent).toBe('Assigned');
    expect(rows[1]!.querySelector('.health-badge')!.classList.contains('ok')).toBe(true);
  });

  it('a second shortcuts assignment replaces rows cleanly (no leaked children)', () => {
    const el = mountForm();
    el.shortcuts = [{ name: 'a', description: 'A', assigned: false }];
    el.shortcuts = [{ name: 'b', description: 'B', assigned: true }];
    const rows = el.shadowRoot!.querySelectorAll('#shortcut-rows .health-row');
    expect(rows.length).toBe(1);
    expect(rows[0]!.querySelector('.health-label')!.textContent).toBe('B');
  });

  it('falls back to the raw command name when description is empty', () => {
    const el = mountForm();
    el.shortcuts = [{ name: 'define-selection', description: '', assigned: false }];
    expect(el.shadowRoot!.querySelector('#shortcut-rows .health-label')!.textContent).toBe(
      'define-selection',
    );
  });

  it('clicking Assign shortcuts fires open-shortcuts-page', () => {
    const el = mountForm();
    const handler = vi.fn();
    el.addEventListener('open-shortcuts-page', handler);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#assign-shortcuts')!.click();
    expect(handler).toHaveBeenCalledOnce();
  });

  it('renders the plain chrome://extensions/shortcuts fallback text unconditionally', () => {
    const el = mountForm();
    expect(el.shadowRoot!.querySelector('.health-url')!.textContent).toBe(
      'chrome://extensions/shortcuts',
    );
  });
});

describe('<settings-form> key paste hygiene (C5)', () => {
  function keyInput(el: SettingsForm): HTMLInputElement {
    return el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
  }
  function hint(el: SettingsForm): HTMLElement {
    return el.shadowRoot!.querySelector<HTMLElement>('#key-hint')!;
  }
  function fire(el: SettingsForm, value: string): void {
    const k = keyInput(el);
    k.value = value;
    k.dispatchEvent(new Event('input'));
  }

  it('shows no hint for a realistic, correctly-prefixed Gemini key', () => {
    const el = mountForm();
    fire(el, 'AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ01234');
    expect(hint(el).hidden).toBe(true);
  });

  it('shows a mismatch hint when an Anthropic-shaped key is typed while Gemini is selected', () => {
    const el = mountForm();
    fire(el, 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789');
    expect(hint(el).hidden).toBe(false);
    expect(hint(el).textContent).toContain('Anthropic');
    expect(hint(el).textContent).toContain('Gemini');
  });

  it('re-evaluates the hint against the now-visible provider on switch', () => {
    const el = mountForm();
    // Gemini field gets an OpenAI-shaped key — mismatch hint shows.
    fire(el, 'sk-ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop');
    expect(hint(el).hidden).toBe(false);
    // Switch to OpenAI: the (empty) OpenAI slot has no key yet — hint clears.
    const provider = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    provider.value = 'openai';
    provider.dispatchEvent(new Event('change'));
    expect(hint(el).hidden).toBe(true);
    // Switch back to Gemini: the stashed mismatched key re-shows its hint.
    provider.value = 'gemini';
    provider.dispatchEvent(new Event('change'));
    expect(hint(el).hidden).toBe(false);
  });

  it('never shows a hint while the Gemini field is env-locked, even for a bad stashed key', () => {
    const el = mountForm();
    el.keyFromEnv = true;
    fire(el, 'sk-ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop'); // no-op: field is locked/read-only
    expect(hint(el).hidden).toBe(true);
  });

  it('emits a normalized apiKey when the pasted value has padding/quotes', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    keyInput(el).value = '  "AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ01234"  ';
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.apiKey).toBe('AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ01234');
  });

  it('normalizes a stashed key across a provider switch, not just on same-provider save', () => {
    const el = mountForm();
    fire(el, '  AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ01234  ');
    const provider = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    provider.value = 'openai'; // triggers commitKeyField() on the Gemini slot before switching
    provider.dispatchEvent(new Event('change'));
    provider.value = 'gemini';
    provider.dispatchEvent(new Event('change'));
    expect(keyInput(el).value).toBe('AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ01234');
  });
});

describe('<settings-form> error-reporting toggle', () => {
  it('reflects errorReporting consent and emits error-reporting-change on toggle', () => {
    const form = mountForm();
    // give it a minimal value so it renders
    form.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'x',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
    };
    form.errorReporting = true;
    const checkbox = form.shadowRoot!.querySelector('#error-reporting') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    let emitted: { enabled: boolean } | undefined;
    form.addEventListener('error-reporting-change', (e: Event) => {
      emitted = (e as CustomEvent<{ enabled: boolean }>).detail;
    });
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    expect(emitted).toEqual({ enabled: false });
  });
});

describe('<settings-form> fully themed (§5.8)', () => {
  it('renders the brand, mark, and device footer (no festive ribbon)', () => {
    const el = mountForm();
    const r = el.shadowRoot!;
    // §5.8 retires the festive ribbon; the Settings mock has no accent strip either.
    expect(r.querySelector('.ribbon')).toBeNull();
    expect(r.querySelector('.accent')).toBeNull();
    expect(r.querySelector('.brand')!.textContent).toContain('AI Dictionary');
    expect(r.querySelector('.mark')).not.toBeNull();
    expect(r.querySelector('footer')!.textContent).toContain('Stays on your device');
  });

  it('wears the --ad-* palette and leaves no native CSS system-color chrome (§5.8 bug guard)', () => {
    const el = mountForm();
    const css = [...el.shadowRoot!.adoptedStyleSheets[0]!.cssRules]
      .map((r) => r.cssText)
      .join('\n');
    // The page must read the Paperlight semantic tokens…
    expect(css).toContain('--ad-surface');
    expect(css).toContain('--ad-accent');
    // …and never fall back to browser-default system colors (§5.8: "if any control still shows
    // browser-default chrome, it is a bug").
    for (const sysColor of [
      'Canvas',
      'CanvasText',
      'ButtonFace',
      'ButtonText',
      'ButtonBorder',
      'Field',
      'GrayText',
      'LinkText',
      'AccentColor',
    ]) {
      expect(css, `must not use the native system color ${sysColor}`).not.toMatch(
        new RegExp(`[:\\s,(]${sysColor}\\b`),
      );
    }
  });

  it('groups controls into Connection, Translation, Appearance, Trigger, Privacy & data, Saved words, Backup & restore, and Quiet sites sections', () => {
    const el = mountForm();
    const heads = [...el.shadowRoot!.querySelectorAll('.sec .sec-h')].map((h) => h.textContent);
    // 'Developer mode' is a hidden section (revealed only by the Konami code) sitting after Translation.
    expect(heads).toEqual([
      'Connection',
      'Check my setup',
      'Translation',
      'Developer mode',
      'Appearance',
      'Trigger',
      'Privacy & data',
      'Saved words',
      'Backup & restore',
      'Quiet sites',
    ]);
  });

  it('keeps every required control (incl. #status) inside the redesigned markup', () => {
    const el = mountForm();
    const r = el.shadowRoot!;
    for (const sel of [
      '#key',
      '#reveal',
      '#target',
      '#tpl',
      '#reset-tpl',
      '#theme',
      '#cache',
      '#history',
      '#dblclick-lookup',
      '#save',
      '#test',
      '#clear-cache',
      '#clear-history',
      '#export',
      '#key-help',
      '#status',
      '#backup-export',
      '#backup-import-merge',
      '#backup-import-replace',
      '#backup-file',
    ]) {
      expect(r.querySelector(sel), `${sel} must still exist`).not.toBeNull();
    }
  });

  it('A14: #dblclick-lookup defaults unchecked, round-trips through value/collect, and rides the save event', () => {
    const el = mountForm();
    const checkbox = el.shadowRoot!.querySelector<HTMLInputElement>('#dblclick-lookup')!;
    expect(checkbox.checked).toBe(false);
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'sepia',
      doubleClickLookup: true,
    };
    expect(checkbox.checked).toBe(true);
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.doubleClickLookup).toBe(true);
  });

  it('uses a single adopted stylesheet', () => {
    const el = mountForm();
    expect(el.shadowRoot!.adoptedStyleSheets.length).toBe(1);
  });

  it('renders a segmented Theme control defaulting to sepia, offering dark + contrast + system', () => {
    const el = mountForm();
    // §5.8 / reference Settings mock: the Theme control is a segmented group of aria-pressed
    // buttons, not a native <select>.
    const seg = el.shadowRoot!.querySelector<HTMLElement>('#theme')!;
    expect(seg.getAttribute('role')).toBe('group');
    const buttons = [...seg.querySelectorAll<HTMLButtonElement>('button[data-pref]')];
    expect(buttons.map((b) => b.dataset.pref)).toEqual(['sepia', 'dark', 'contrast', 'system']);
    // Default = sepia pressed, the rest unpressed.
    expect(buttons.find((b) => b.getAttribute('aria-pressed') === 'true')!.dataset.pref).toBe(
      'sepia',
    );
  });

  it('round-trips the theme through value (pressed segment) and the save event', () => {
    const el = mountForm();
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: true,
      theme: 'dark',
    };
    const pressed = el.shadowRoot!.querySelector<HTMLButtonElement>(
      '#theme button[aria-pressed="true"]',
    )!;
    expect(pressed.dataset.pref).toBe('dark');
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.theme).toBe('dark');
  });

  it('keeps the env notice hidden until keyFromEnv is set', () => {
    const el = mountForm();
    const notice = el.shadowRoot!.querySelector<HTMLElement>('#env-notice')!;
    expect(notice.hidden).toBe(true);
    el.keyFromEnv = true;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toBe(ENV_KEY_NOTICE);
  });

  it('[B3] renders a "Highlight saved words on pages" checkbox that round-trips through value and save', () => {
    const el = mountForm();
    const label = el
      .shadowRoot!.querySelector<HTMLInputElement>('#highlight-saved')!
      .closest<HTMLElement>('label.check')!;
    expect(label.textContent?.trim()).toBe('Highlight saved words on pages');
    el.value = {
      provider: 'gemini',
      apiKey: '',
      openaiApiKey: '',
      anthropicApiKey: '',
      promptEnvelope: '',
      targetLang: 'vi',
      outputFormat: 'T',
      cacheEnabled: true,
      saveHistory: true,
      highlightSavedWords: false,
      theme: 'sepia',
    };
    const checkbox = el.shadowRoot!.querySelector<HTMLInputElement>('#highlight-saved')!;
    expect(checkbox.checked).toBe(false);
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(captured!.highlightSavedWords).toBe(false);
  });

  it('applies the picked theme to the host immediately on press — live preview, before Save (issue #51)', () => {
    // The host CSS folds in THEME_CSS keyed off :host([data-ad-theme="…"]), so stamping the host
    // attribute the instant a segment is pressed re-themes the whole page. Persistence on Save.
    const el = mountForm();
    const seg = el.shadowRoot!.querySelector<HTMLElement>('#theme')!;
    for (const value of ['dark', 'system', 'contrast', 'sepia'] as const) {
      const btn = seg.querySelector<HTMLButtonElement>(`button[data-pref="${value}"]`)!;
      btn.click();
      expect(el.getAttribute('data-ad-theme')).toBe(value);
      expect(btn.getAttribute('aria-pressed')).toBe('true');
    }
  });
});

// Shared base for the Advanced-disclosure suite; each case overrides promptEnvelope.
function baseValue(promptEnvelope: string): SettingsFormValue {
  return {
    provider: 'gemini',
    apiKey: '',
    openaiApiKey: '',
    anthropicApiKey: '',
    promptEnvelope,
    targetLang: 'vi',
    outputFormat: 'T',
    cacheEnabled: true,
    saveHistory: true,
    highlightSavedWords: true,
    theme: 'sepia',
  };
}

describe('<settings-form> Advanced prompt envelope (#62)', () => {
  const envArea = (el: SettingsForm) =>
    el.shadowRoot!.querySelector<HTMLTextAreaElement>('#envelope')!;
  const collect = (el: SettingsForm): SettingsFormValue => {
    let captured!: SettingsFormValue;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    return captured;
  };

  it('a stored custom envelope is shown in the Advanced textarea and round-trips on save', () => {
    const el = mountForm();
    el.value = baseValue('MY ENV {word}');
    expect(envArea(el).value).toBe('MY ENV {word}');
    expect(collect(el).promptEnvelope).toBe('MY ENV {word}');
  });

  it('an empty envelope prefills the REAL default envelope but still reads "" until edited', () => {
    const el = mountForm();
    el.value = baseValue('');
    // Prefill-from-reality: the textarea shows the built-in envelope so the user can edit from it…
    expect(envArea(el).value).toBe(PROMPT_ENVELOPE);
    // …but the emitted value stays '' (meaning "use built-in") until the user actually edits.
    expect(collect(el).promptEnvelope).toBe('');
  });

  it('editing the prefilled envelope makes the value read the edited text', () => {
    const el = mountForm();
    el.value = baseValue('');
    const ta = envArea(el);
    ta.value = 'edited envelope {word}';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    expect(collect(el).promptEnvelope).toBe('edited envelope {word}');
  });

  it('Reset to default re-prefills the built-in envelope and returns the value to ""', () => {
    const el = mountForm();
    el.value = baseValue('MY ENV {word}');
    el.shadowRoot!.querySelector<HTMLButtonElement>('#envelope-reset')!.click();
    expect(envArea(el).value).toBe(PROMPT_ENVELOPE);
    expect(collect(el).promptEnvelope).toBe('');
  });
});

const KONAMI = [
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

function press(code: string, target: EventTarget = window): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, composed: true }));
}

describe('<settings-form> Konami-gated Developer mode (#62)', () => {
  const panel = (el: SettingsForm) => el.shadowRoot!.querySelector<HTMLElement>('#devpanel')!;
  const prompt = (el: SettingsForm) => el.shadowRoot!.querySelector<HTMLElement>('#devprompt')!;
  const envArea = (el: SettingsForm) =>
    el.shadowRoot!.querySelector<HTMLTextAreaElement>('#envelope')!;

  it('the full Konami sequence unlocks the Developer panel and shows the assembled prompt', () => {
    const el = mountForm();
    el.value = baseValue(''); // basic mode: default envelope
    expect(panel(el).hidden).toBe(true);
    for (const code of KONAMI) press(code);
    expect(panel(el).hidden).toBe(false);
    const text = prompt(el).textContent ?? '';
    expect(text).toContain('serendipity'); // demo word/context
    expect(text).toContain('[redact]'); // demo title PII redacted live
    expect(text).toContain('Keep the response under 200 words.'); // default-envelope constraint
  });

  it('a wrong key mid-sequence resets progress; the full sequence afterwards still unlocks', () => {
    const el = mountForm();
    el.value = baseValue('');
    press('KeyZ'); // bogus — resets progress
    for (const code of KONAMI) press(code);
    expect(panel(el).hidden).toBe(false);
  });

  it('keydown while an input/textarea is focused does NOT advance the sequence', () => {
    const el = mountForm();
    el.value = baseValue('');
    const ta = envArea(el);
    // Typing the sequence inside the envelope editor must never unlock (composedPath()[0] is the textarea).
    for (const code of KONAMI) press(code, ta);
    expect(panel(el).hidden).toBe(true);
  });

  it('with a custom envelope the mode line reads Advanced and the prompt reflects it, live-updating on edit', () => {
    const el = mountForm();
    el.value = baseValue('CUSTOM {word} envelope');
    for (const code of KONAMI) press(code);
    expect(el.shadowRoot!.querySelector('#devmode')!.textContent).toBe(
      'Advanced — custom envelope',
    );
    expect(prompt(el).textContent).toBe('CUSTOM serendipity envelope');
    // Editing the envelope textarea re-renders the panel live.
    const ta = envArea(el);
    ta.value = 'X {word}';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    expect(prompt(el).textContent).toBe('X serendipity');
  });

  it('does not persist the unlock: a fresh instance starts locked', () => {
    const first = mountForm();
    first.value = baseValue('');
    for (const code of KONAMI) press(code);
    expect(panel(first).hidden).toBe(false);
    const second = mountForm();
    second.value = baseValue('');
    expect(panel(second).hidden).toBe(true);
  });
});

describe('<settings-form> sticky save bar + dirty state (A16)', () => {
  const val = (over: Partial<SettingsFormValue> = {}): SettingsFormValue => ({
    provider: 'gemini',
    apiKey: '',
    openaiApiKey: '',
    anthropicApiKey: '',
    promptEnvelope: '',
    targetLang: 'vi',
    outputFormat: 'T',
    cacheEnabled: true,
    saveHistory: true,
    highlightSavedWords: true,
    theme: 'sepia',
    ...over,
  });
  const dirty = (el: SettingsForm) => el.shadowRoot!.querySelector<HTMLElement>('#dirty')!;
  const hint = (el: SettingsForm) => el.shadowRoot!.querySelector<HTMLElement>('.savebar .muted')!;

  it('starts clean after hydration: cue hidden, resting hint shown', () => {
    const el = mountForm();
    el.value = val();
    expect(dirty(el).hidden).toBe(true);
    expect(hint(el).hidden).toBe(false);
  });

  it('typing in a field marks the form dirty (cue shown, hint hidden)', () => {
    const el = mountForm();
    el.value = val();
    const tpl = el.shadowRoot!.querySelector<HTMLTextAreaElement>('#tpl')!;
    tpl.value = 'edited';
    tpl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
    expect(hint(el).hidden).toBe(true);
  });

  it('changing a checkbox marks the form dirty', () => {
    const el = mountForm();
    el.value = val();
    const cache = el.shadowRoot!.querySelector<HTMLInputElement>('#cache')!;
    cache.checked = false;
    cache.dispatchEvent(new Event('change', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
  });

  it('[B3] changing the highlight-saved-words checkbox marks the form dirty', () => {
    const el = mountForm();
    el.value = val();
    const highlight = el.shadowRoot!.querySelector<HTMLInputElement>('#highlight-saved')!;
    highlight.checked = false;
    highlight.dispatchEvent(new Event('change', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
  });

  it('changing the provider marks the form dirty', () => {
    const el = mountForm();
    el.value = val();
    const select = el.shadowRoot!.querySelector<HTMLSelectElement>('#provider')!;
    select.value = 'openai';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
  });

  it('pressing a theme segment marks the form dirty', () => {
    const el = mountForm();
    el.value = val();
    const btn = el.shadowRoot!.querySelector<HTMLButtonElement>('#theme button[data-pref="dark"]')!;
    btn.click();
    expect(dirty(el).hidden).toBe(false);
  });

  it('saving clears the dirty cue', () => {
    const el = mountForm();
    el.value = val();
    const tpl = el.shadowRoot!.querySelector<HTMLTextAreaElement>('#tpl')!;
    tpl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
    el.shadowRoot!.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(dirty(el).hidden).toBe(true);
    expect(hint(el).hidden).toBe(false);
  });

  it('re-hydrating via value resets a dirty form to clean', () => {
    const el = mountForm();
    el.value = val();
    el.shadowRoot!.querySelector('#tpl')!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dirty(el).hidden).toBe(false);
    el.value = val({ outputFormat: 'fresh' });
    expect(dirty(el).hidden).toBe(true);
  });

  it('Restore default template marks the form dirty', () => {
    const el = mountForm();
    el.value = val({ outputFormat: 'my custom prompt' });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#reset-tpl')!.click();
    expect(dirty(el).hidden).toBe(false);
    confirmSpy.mockRestore();
  });

  it('Reset envelope marks the form dirty', () => {
    const el = mountForm();
    el.value = val({ promptEnvelope: 'MY ENV {word}' });
    el.shadowRoot!.querySelector<HTMLButtonElement>('#envelope-reset')!.click();
    expect(dirty(el).hidden).toBe(false);
  });

  it('toggling error-reporting does NOT mark the save form dirty', () => {
    const el = mountForm();
    el.value = val();
    const cb = el.shadowRoot!.querySelector<HTMLInputElement>('#error-reporting')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(dirty(el).hidden).toBe(true);
  });

  it('pins the save bar with position:sticky using tokens', () => {
    const el = mountForm();
    const css = [...el.shadowRoot!.adoptedStyleSheets[0]!.cssRules]
      .map((r) => r.cssText)
      .join('\n')
      .replace(/\s+/g, '');
    expect(css).toContain('position:sticky');
    expect(css).toContain('.savebar'); // rule present
  });

  it('has no axe violations with the dirty cue shown', async () => {
    const el = mountForm();
    el.value = val();
    el.shadowRoot!.querySelector('#tpl')!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(await axeViolations(el)).toEqual([]);
  });
});

describe('<settings-form> backup & restore (B9)', () => {
  it('clicking Export backup dispatches a composed backup-export event', () => {
    const el = mountForm();
    let event: CustomEvent | undefined;
    document.body.addEventListener('backup-export', (e) => {
      event = e as CustomEvent;
    });
    el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-export')!.click();
    expect(event).toBeDefined();
    expect(event!.composed).toBe(true);
  });

  it('clicking Import (merge) opens the file picker with no confirm prompt', () => {
    const el = mountForm();
    const confirmSpy = vi.spyOn(window, 'confirm');
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click');
    el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-import-merge')!.click();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    confirmSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('choosing a file after Import (merge) dispatches backup-import with mode "merge"', () => {
    const el = mountForm();
    el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-import-merge')!.click();
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('#backup-file')!;
    const file = new File(['{}'], 'backup.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    let captured: BackupImportRequest | undefined;
    document.body.addEventListener('backup-import', (e) => {
      captured = (e as CustomEvent<BackupImportRequest>).detail;
    });
    input.dispatchEvent(new Event('change'));
    expect(captured?.mode).toBe('merge');
    expect(captured?.file).toBe(file);
  });

  it('clicking Import (replace) prompts confirm(); a false answer never opens the file picker', () => {
    const el = mountForm();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click');
    el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-import-replace')!.click();
    expect(clickSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('clicking Import (replace) with a true confirm answer opens the picker and tags mode "replace"', () => {
    const el = mountForm();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-import-replace')!.click();
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('#backup-file')!;
    const file = new File(['{}'], 'backup.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    let captured: BackupImportRequest | undefined;
    document.body.addEventListener('backup-import', (e) => {
      captured = (e as CustomEvent<BackupImportRequest>).detail;
    });
    input.dispatchEvent(new Event('change'));
    expect(captured?.mode).toBe('replace');
    confirmSpy.mockRestore();
  });

  it('the file input resets after change so choosing the same file twice fires backup-import twice', () => {
    const el = mountForm();
    const file = new File(['{}'], 'backup.json', { type: 'application/json' });
    let count = 0;
    document.body.addEventListener('backup-import', () => count++);
    for (let i = 0; i < 2; i++) {
      el.shadowRoot!.querySelector<HTMLButtonElement>('#backup-import-merge')!.click();
      const input = el.shadowRoot!.querySelector<HTMLInputElement>('#backup-file')!;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
    }
    expect(count).toBe(2);
  });
});

describe('<settings-form> fix-key mode (C6)', () => {
  it('enterFixKeyMode focuses the key field and shows likely-cause status copy', () => {
    const el = mountForm();
    el.enterFixKeyMode();
    const key = el.shadowRoot!.querySelector<HTMLInputElement>('#key')!;
    expect(el.shadowRoot!.activeElement).toBe(key);
    const status = el.shadowRoot!.querySelector<HTMLElement>('#status')!;
    expect(status.hidden).toBe(false);
    expect(status.textContent).toContain('rejected');
    expect(status.classList.contains('error')).toBe(true);
  });

  it('consumeAutoRetest is false before enterFixKeyMode, true exactly once after', () => {
    const el = mountForm();
    expect(el.consumeAutoRetest()).toBe(false);
    el.enterFixKeyMode();
    expect(el.consumeAutoRetest()).toBe(true);
    expect(el.consumeAutoRetest()).toBe(false);
  });
});

describe('<settings-form> try it now CTA (C3)', () => {
  it('the try-it CTA starts hidden', () => {
    const form = mountForm();
    expect(form.shadowRoot!.getElementById('tryit-cta')!.hidden).toBe(true);
  });

  it('tryIt = true reveals the CTA; tryIt = false hides it again', () => {
    const form = mountForm();
    form.tryIt = true;
    expect(form.shadowRoot!.getElementById('tryit-cta')!.hidden).toBe(false);
    form.tryIt = false;
    expect(form.shadowRoot!.getElementById('tryit-cta')!.hidden).toBe(true);
  });

  it('clicking "Try it on a real page" dispatches a composed tryit-open event', () => {
    const form = mountForm();
    form.tryIt = true;
    const handler = vi.fn();
    document.body.addEventListener('tryit-open', handler);
    (form.shadowRoot!.getElementById('tryit-open') as HTMLButtonElement).click();
    document.body.removeEventListener('tryit-open', handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('<settings-form> quiet sites (A13)', () => {
  it('quietSites renders one <li> per domain with a Remove button', () => {
    const el = mountForm();
    el.quietSites = ['example.com'];
    const items = el.shadowRoot!.querySelectorAll('#quiet-list li');
    expect(items.length).toBe(1);
    expect(items[0]!.textContent).toContain('example.com');
    expect(el.shadowRoot!.querySelector<HTMLButtonElement>('#quiet-list li button')).not.toBeNull();
  });

  it('an empty quietSites list renders the empty-state message', async () => {
    const el = mountForm();
    el.quietSites = [];
    const ul = el.shadowRoot!.querySelector('#quiet-list')!;
    expect(ul.querySelector('.quiet-empty')).not.toBeNull();
    // The empty-state message is a valid <li> (not a <p> child of <ul>); it carries no Remove
    // button, so there are zero *removable domain rows*.
    expect(ul.querySelectorAll('li button').length).toBe(0);
    expect(await axeViolations(el)).toEqual([]);
  });

  it('typing a domain and clicking Add dispatches a composed add-quiet-site event with the trimmed domain, then clears the input', () => {
    const el = mountForm();
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('#quiet-domain')!;
    input.value = '  example.com  ';
    const handler = vi.fn();
    el.addEventListener('add-quiet-site', handler);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#quiet-add')!.click();
    expect(handler).toHaveBeenCalledTimes(1);
    const event = handler.mock.calls[0]![0] as CustomEvent<{ domain: string }>;
    expect(event.detail).toEqual({ domain: 'example.com' });
    expect(input.value).toBe('');
  });

  it('clicking Add with an empty input is a no-op (no event)', () => {
    const el = mountForm();
    const handler = vi.fn();
    el.addEventListener('add-quiet-site', handler);
    el.shadowRoot!.querySelector<HTMLButtonElement>('#quiet-add')!.click();
    expect(handler).not.toHaveBeenCalled();
  });

  it("clicking a row's Remove button dispatches remove-quiet-site with that row's domain", () => {
    const el = mountForm();
    el.quietSites = ['example.com', 'other.com'];
    const handler = vi.fn();
    el.addEventListener('remove-quiet-site', handler);
    const rows = el.shadowRoot!.querySelectorAll<HTMLButtonElement>('#quiet-list li button');
    rows[1]!.click(); // other.com's row
    expect(handler).toHaveBeenCalledTimes(1);
    const event = handler.mock.calls[0]![0] as CustomEvent<{ domain: string }>;
    expect(event.detail).toEqual({ domain: 'other.com' });
  });
});

describe('<settings-form> hidden lookup server fields (S4)', () => {
  const root = (el: SettingsForm) => el.shadowRoot!;
  const submit = (el: SettingsForm): SettingsFormValue | undefined => {
    let captured: SettingsFormValue | undefined;
    el.addEventListener('save', (e) => {
      captured = (e as CustomEvent<SettingsFormValue>).detail;
    });
    root(el)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return captured;
  };

  it('has no server field and no server text before the Konami code, and keeps 3 providers', () => {
    const el = mountForm();
    el.value = {
      ...baseValue(''),
      customServerUrl: 'https://dict.example.com',
      customServerToken: 't',
    };
    expect(root(el).querySelector('#server-url')).toBeNull();
    expect(root(el).querySelector('#server-token')).toBeNull();
    expect(root(el).textContent).not.toContain('Server URL');
    expect(root(el).textContent).not.toContain('Custom server');
    expect(root(el).querySelectorAll('#provider option')).toHaveLength(3);
  });

  it('echoes the saved values on save while the fields are hidden', () => {
    const el = mountForm();
    el.value = {
      ...baseValue(''),
      customServerUrl: 'https://dict.example.com',
      customServerToken: 't',
    };
    const v = submit(el)!;
    expect(v.customServerUrl).toBe('https://dict.example.com');
    expect(v.customServerToken).toBe('t');
  });

  it('shows both fields after the code, fills them, and saves the normalized URL', () => {
    const el = mountForm();
    el.value = {
      ...baseValue(''),
      customServerUrl: 'https://dict.example.com',
      customServerToken: 't',
    };
    for (const code of KONAMI) press(code);
    const url = root(el).querySelector<HTMLInputElement>('#server-url')!;
    const token = root(el).querySelector<HTMLInputElement>('#server-token')!;
    expect(url.value).toBe('https://dict.example.com');
    expect(token.type).toBe('password');
    url.value = 'http://127.0.0.1:9000/';
    token.value = ' tok ';
    const v = submit(el)!;
    expect(v.customServerUrl).toBe('http://127.0.0.1:9000');
    expect(v.customServerToken).toBe('tok');
  });

  it('refuses a plain http URL for a public host and does not emit save', () => {
    const el = mountForm();
    el.value = baseValue('');
    for (const code of KONAMI) press(code);
    root(el).querySelector<HTMLInputElement>('#server-url')!.value = 'http://dict.example.com';
    root(el).querySelector<HTMLInputElement>('#server-token')!.value = 't';
    expect(submit(el)).toBeUndefined();
    expect(root(el).querySelector('#status')!.textContent).toContain('Server URL must start with');
  });

  it('keeps the setup-check rows for the three key providers when the custom server is set', () => {
    const el = mountForm();
    el.value = {
      ...baseValue(''),
      apiKey: 'AIza-x',
      customServerUrl: 'https://dict.example.com',
      customServerToken: 't',
    };
    expect(root(el).querySelectorAll('.health-row[id^="key-status-"]')).toHaveLength(3);
    expect(root(el).querySelector('#key-status-gemini-badge')!.textContent).toBe('Configured');
    expect(root(el).querySelector('#key-status-openai-badge')!.textContent).toBe('Missing');
    expect(root(el).querySelector('#key-status-custom')).toBeNull();
  });
});
