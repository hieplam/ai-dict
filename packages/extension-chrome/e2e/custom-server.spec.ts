/**
 * End-to-end lock for the hidden custom server (task S4, goal rows 3 and 5 of the lookup server
 * design). The built extension calls a real local HTTP server process (real routes and access
 * token check, fake Claude). Cases:
 *  1. hidden: no custom server control before the Konami code, and the provider select is unchanged;
 *  2. lookup: after the code, the owner saves the two fields and select -> Define shows the card
 *     text that the fixture server streamed;
 *  3. wrong token: the card shows the invalid-key state;
 *  4. isolation: only the service worker and the options page hold the token and the URL.
 */
import { test, expect } from './fixtures';
import type { BrowserContext, Page } from '@playwright/test';
import {
  seedSettings,
  gotoFixture,
  selectWord,
  openTrigger,
  mockGemini,
  getServiceWorker,
} from './helpers';
import {
  FIXTURE_TEXT,
  FIXTURE_TOKEN,
  startFixtureServer,
  type FixtureServer,
} from './custom-server-fixture';

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const;

let server: FixtureServer;
test.beforeAll(async () => {
  server = await startFixtureServer();
});
test.afterAll(async () => {
  await server.close();
});

async function openOptions(context: BrowserContext, extensionId: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await seedSettings(page); // a Gemini key is present, so the settings screen shows (no onboarding)
  await page.reload();
  await page.waitForSelector('settings-form');
  return page;
}

async function unlockDeveloperPanel(page: Page): Promise<void> {
  await page.locator('settings-form h1.title').click();
  for (const key of KONAMI) await page.keyboard.press(key);
  await expect(page.locator('settings-form #devpanel')).toBeVisible();
}

async function saveServer(page: Page, url: string, token: string): Promise<void> {
  const form = page.locator('settings-form');
  await form.getByLabel('Server URL').fill(url);
  await form.getByLabel('Access token', { exact: true }).fill(token);
  await form.locator('#save').click();
  await expect(form.locator('#status')).toContainText('Settings saved');
}

async function defineBank(page: Page): Promise<void> {
  await gotoFixture(page);
  await page.waitForTimeout(1_000);
  await selectWord(page, 't', 'bank');
  await openTrigger(page);
}

test.describe('custom server (hidden)', () => {
  test('case 1: no custom server control before the Konami code, and 3 providers in the select', async ({
    context,
    extensionId,
  }) => {
    const page = await openOptions(context, extensionId);
    const form = page.locator('settings-form');
    await expect(form.getByLabel('Server URL')).toHaveCount(0);
    await expect(form.getByLabel('Access token')).toHaveCount(0);
    expect(await form.evaluate((el) => el.shadowRoot?.textContent ?? '')).not.toContain(
      'Custom server',
    );
    expect(await form.evaluate((el) => el.shadowRoot?.textContent ?? '')).not.toContain(
      'Server URL',
    );
    const values = await form
      .locator('#provider option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(values).toEqual(['gemini', 'openai', 'anthropic']);
    await page.close();
  });

  test('case 2: after the code, save both fields, then select and Define shows the server text', async ({
    context,
    extensionId,
  }) => {
    const page = await openOptions(context, extensionId);
    await unlockDeveloperPanel(page);
    await saveServer(page, server.url, FIXTURE_TOKEN);

    const before = server.lookupCalls();
    await defineBank(page);
    await expect(page.locator('bottom-sheet lookup-card')).toContainText(
      'answered by the fixture lookup server.',
      { timeout: 10_000 },
    );
    await expect(page.locator('bottom-sheet lookup-card')).toContainText('A rising slope');
    expect(server.lookupCalls()).toBe(before + 1);
    expect(FIXTURE_TEXT).toContain('answered by the fixture lookup server.');
    await page.close();
  });

  test('case 3: a wrong access token shows the invalid-key state', async ({
    context,
    extensionId,
  }) => {
    // A working Gemini mock: if the selector fell back in silence, the card would show its answer.
    const gemini = await mockGemini(context);
    const page = await openOptions(context, extensionId);
    await unlockDeveloperPanel(page);
    await saveServer(page, server.url, 'a-wrong-access-token-0123456789abcdefghij');

    const before = server.lookupCalls();
    await defineBank(page);
    const card = page.locator('bottom-sheet lookup-card');
    await expect(card).toContainText('The server rejected the access token.', { timeout: 15_000 });
    await expect(card.locator('.setup-cta')).toHaveText('Fix key in Settings');
    expect(server.lookupCalls()).toBe(before); // a wrong token never reaches the lookup
    expect(gemini.count).toBe(0); // no silent fallback to another provider
    await page.close();
  });

  test('case 4: only the service worker and the options page hold the token and the URL', async ({
    context,
    extensionId,
  }) => {
    const page = await openOptions(context, extensionId);
    await unlockDeveloperPanel(page);
    await saveServer(page, server.url, FIXTURE_TOKEN);

    // The service worker reads chrome.storage.local: the token and the URL are there.
    const sw = await getServiceWorker(context);
    const stored = await sw.evaluate(async () => {
      const { settings } = (await chrome.storage.local.get('settings')) as {
        settings: { customServerUrl?: string; customServerToken?: string };
      };
      return settings;
    });
    expect(stored.customServerUrl).toBe(server.url);
    expect(stored.customServerToken).toBe(FIXTURE_TOKEN);

    // The settings reply that a content script gets: custom is configured, no value is in it.
    const reply = await page.evaluate(() => chrome.runtime.sendMessage({ type: 'settings.get' }));
    const replyText = JSON.stringify(reply);
    expect(reply.settings.configuredProviders).toContain('custom');
    expect(replyText).not.toContain(FIXTURE_TOKEN);
    expect(replyText).not.toContain(server.url);

    // A backup file made in the options page holds neither value.
    const downloadPromise = page.waitForEvent('download');
    await page.locator('settings-form #backup-export').click();
    const download = await downloadPromise;
    const chunks: Buffer[] = [];
    for await (const chunk of (await download.createReadStream())!) chunks.push(chunk as Buffer);
    const backup = Buffer.concat(chunks).toString('utf8');
    expect(backup.length).toBeGreaterThan(10);
    expect(backup).not.toContain(FIXTURE_TOKEN);
    expect(backup).not.toContain(server.url);
    await page.close();
  });
});
