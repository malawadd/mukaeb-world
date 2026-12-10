import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

const quality = (page: Page) => page.getByRole('combobox', { name: 'Graphics quality' });

async function rendered(page: Page, tier: 'low' | 'high') {
  const canvas = page.locator('[data-graphics=ready] canvas');
  await expect(canvas).toHaveAttribute('data-graphics-quality', tier, { timeout: 30000 });
  await expect(canvas).toHaveCount(1);
  const ratio = await canvas.evaluate(element => (element as HTMLCanvasElement).width / element.clientWidth);
  expect(ratio).toBeCloseTo(tier === 'low' ? 1 : 1.5, 2);
}

test.use({ deviceScaleFactor: 1.5 });

test('starts low on limited hardware and keeps a manual choice across views and reloads', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/Could not initialize shader|gl\.getProgramInfoLog|ERROR: \d+:\d+:/.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
  await page.goto('/');
  await expect(quality(page)).toHaveValue('auto');
  await expect(quality(page).locator('option:checked')).toHaveText('Auto (Low)');
  await page.getByRole('link', { name: 'West Spring', exact: true }).click();
  await rendered(page, 'low');
  const world = page.getByRole('region', { name: 'West Spring world' });
  await page.keyboard.press('KeyF');
  await expect(world).toHaveAttribute('data-ride', 'flight');
  await page.getByText('Controls & settings').click();
  await quality(page).selectOption('high');
  await rendered(page, 'high');
  await expect(world).toHaveAttribute('data-ride', 'flight');
  await page.getByRole('button', { name: '2.5D' }).click();
  await rendered(page, 'high');
  await quality(page).selectOption('low');
  await rendered(page, 'low');
  await expect(world).toHaveAttribute('data-ride', 'flight');
  await page.reload();
  await rendered(page, 'low');
  await page.getByText('Controls & settings').click();
  await expect(quality(page)).toHaveValue('low');
  expect(errors).toEqual([]);
});

test('shares the title preference with Free Roam and Saltglass', async ({ page }) => {
  await page.addInitScript(appearance => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
  }, defaultAppearance);
  await page.goto('/');
  await quality(page).selectOption('low');
  await page.goto('/#/free-roam');
  await rendered(page, 'low');
  await page.getByRole('button', { name: '2.5D' }).click();
  await rendered(page, 'low');
  await page.getByText('View & sound', { exact: true }).click();
  await quality(page).selectOption('high');
  await rendered(page, 'high');
  await page.goto('/#/playground');
  await expect(page.getByRole('region', { name: 'Saltglass Gate courtyard' })).toBeVisible();
  await rendered(page, 'high');
  await quality(page).selectOption('low');
  await rendered(page, 'low');
  await page.getByRole('button', { name: '3D Beta' }).click();
  await rendered(page, 'low');
});
