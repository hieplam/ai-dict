/**
 * Agent acceptance of the lookup server epic (task S7, the acceptance bar): the built extension
 * calls the REAL route: extension -> public hostname of the tunnel -> lookup server -> Claude.
 * No mock and no route interception here (rule-live-e2e-purity). The spec asserts structure only:
 * the card leaves the loading state, shows a headword and a non-empty definition, and shows no
 * error state. It reads LOOKUP_PUBLIC_URL and LOOKUP_ACCESS_TOKEN from the environment at run
 * time and skips with a warning when one is missing (CI). It never writes either value anywhere.
 * Run with: bun run server:tunnel (coordinator), then this spec with both variables set.
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { seedSettings, gotoFixture, selectWord, openTrigger } from './helpers';
import { LIVE_TIMEOUT_MS } from './helpers-live';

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

async function saveCustomServer(page: Page, url: string, token: string): Promise<void> {
  await page.locator('settings-form h1.title').click();
  for (const key of KONAMI) await page.keyboard.press(key);
  const form = page.locator('settings-form');
  await expect(form.locator('#devpanel')).toBeVisible();
  await form.getByLabel('Server URL').fill(url);
  await form.getByLabel('Access token', { exact: true }).fill(token);
  await form.locator('#save').click();
  await expect(form.locator('#status')).toContainText('Settings saved');
}

test.describe('custom server through the tunnel (live Claude)', () => {
  test('select -> Define -> card shows a definition from the real route', async ({
    context,
    extensionId,
  }) => {
    test.setTimeout(LIVE_TIMEOUT_MS + 60_000);
    const url = process.env.LOOKUP_PUBLIC_URL ?? '';
    const token = process.env.LOOKUP_ACCESS_TOKEN ?? '';
    if (url === '' || token === '') {
      test.info().annotations.push({
        type: 'warning',
        description: 'LOOKUP_PUBLIC_URL or LOOKUP_ACCESS_TOKEN unset - live coverage did NOT run',
      });
      test.skip(true, 'LOOKUP_PUBLIC_URL or LOOKUP_ACCESS_TOKEN unset');
      return;
    }

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await seedSettings(options); // a Gemini key is present, so the settings screen shows
    await options.reload();
    await options.waitForSelector('settings-form');
    await saveCustomServer(options, url, token);
    await options.close(); // no failure screenshot of the options page can show the values

    const page = await context.newPage();
    await gotoFixture(page, 'She sat on the bank of the river.');
    await page.waitForTimeout(1_000);
    await selectWord(page, 't', 'bank');
    await expect(page.locator('lookup-trigger')).toBeAttached({ timeout: 5_000 });
    await openTrigger(page);

    const card = page.locator('lookup-card');
    await expect(card).toBeAttached({ timeout: 10_000 });
    // The card leaves the loading state and the streaming state.
    await expect(card.locator('.loadrow')).toHaveCount(0, { timeout: LIVE_TIMEOUT_MS });
    await expect(card).not.toHaveAttribute('data-streaming', /.*/, { timeout: LIVE_TIMEOUT_MS });
    // No error state.
    await expect(card.locator('.err')).toHaveCount(0);
    // A headword and a non-empty definition.
    await expect(card.locator('h2').first()).toHaveText('bank');
    const answer = card.locator('.lookup-answer');
    await expect(answer).toBeVisible();
    expect((await answer.innerText()).trim().length).toBeGreaterThan(0);
  });
});
