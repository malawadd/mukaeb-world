import { expect, test, type Locator, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { courtyard, lightCourtyardLantern } from './helpers/origin-flow';

async function seedLegacy(page: Page, story: 'childhood' | 'complete') {
  await page.addInitScript(({ appearance, story }) => {
    localStorage.setItem('mukaeb-world:profile:v2', JSON.stringify({ appearance, story }));
  }, { appearance: defaultAppearance, story });
}

async function approach(page: Page, keys: string[], interaction: Locator) {
  await Promise.all(keys.map((key) => page.keyboard.down(key)));
  try { await expect(interaction).toBeEnabled({ timeout: 12_000 }); }
  finally { await Promise.all(keys.map((key) => page.keyboard.up(key))); }
}

const elapsed = async (clock: Locator) => Number(await clock.getAttribute('data-conversation-ms'));

test('the keeper conversation keeps its presentation time when changing views', async ({ page }) => {
  await seedLegacy(page, 'complete');
  await page.goto('/#/playground');
  const scene = page.getByRole('region', { name: 'Saltglass Gate courtyard' });
  const clock = scene.locator('.game-canvas');
  const talk = page.getByRole('button', { name: 'Talk to the keeper', exact: true });
  await expect(scene).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await approach(page, ['KeyA', 'KeyW'], talk);
  await page.keyboard.press('KeyE');
  await expect(page.getByText('Saltglass keeper', { exact: true })).toBeVisible();
  await expect.poll(() => elapsed(clock)).toBeGreaterThan(350);
  const spriteTime = await elapsed(clock);
  await page.getByRole('button', { name: '3D Beta', exact: true }).click();
  await expect(scene).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(page.getByText('Saltglass keeper', { exact: true })).toBeVisible();
  await expect.poll(() => elapsed(clock)).toBeGreaterThan(spriteTime + 250);
  await page.keyboard.press('Escape');
  await expect(page.getByText('Saltglass keeper', { exact: true })).toBeHidden();
  await expect(scene.locator('[data-conversation-ms]')).toHaveCount(0);
  await expect(page.getByText('Find the sun cube on the sandstone pedestal.', { exact: true })).toBeVisible();
});

test('Mom and Dad use separate presentation clocks in the legacy courtyard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedLegacy(page, 'childhood');
  await page.goto('/#/childhood');
  const area = courtyard(page);
  const clock = area.locator('.origin-canvas-slot');
  const talk = area.getByRole('button', { name: 'Talk to Mom', exact: true });
  await expect(area).toHaveAttribute('data-childhood-status', 'ready', { timeout: 20_000 });
  await approach(page, ['KeyD'], talk);
  await page.keyboard.press('KeyE');
  await expect(clock).toHaveAttribute('data-conversation-speaker', 'mom');
  await expect.poll(() => elapsed(clock)).toBeGreaterThan(350);
  await area.getByRole('button', { name: 'Close dialogue', exact: true }).click();
  await expect(area.locator('[data-conversation-ms]')).toHaveCount(0);
  await lightCourtyardLantern(page);
  await expect(clock).toHaveAttribute('data-conversation-speaker', 'dad');
  await expect.poll(() => elapsed(clock)).toBeGreaterThan(250);
  await expect(area.getByRole('button', { name: 'Continue to menu', exact: true })).toBeEnabled();
});
