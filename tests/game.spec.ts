import { expect, test, type Page } from '@playwright/test';
import { finishFirstVisit } from './helpers/origin-flow';

const appearanceKey = 'traveler:indigo:lavender:serious:sparkle:scar';
const canvas = (page: Page) => page.getByRole('region', { name: 'Saltglass Gate courtyard' });
const preview = (page: Page) => page.getByRole('region', { name: 'Character preview' });
const angle = (page: Page) => page.getByRole('region', { name: 'Rotate Mukaeb' });

async function newCharacter(page: Page, customized = false) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create Mukaeb' }).click();
  if (customized) {
    await page.getByRole('button', { name: 'Lavender', exact: true }).click();
    await page.getByRole('button', { name: 'Serious', exact: true }).click();
    await page.getByRole('button', { name: 'Sparkle', exact: true }).click();
    await page.getByRole('button', { name: 'Scar', exact: true }).click();
    await page.getByRole('tab', { name: 'Clothes' }).click();
    await page.getByRole('button', { name: 'Traveler', exact: true }).click();
    await page.getByRole('button', { name: 'Indigo', exact: true }).click();
    await expect(angle(page)).toHaveAttribute('data-appearance-key', appearanceKey);
  }
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await finishFirstVisit(page);
  await expect(page.getByRole('link', { name: 'Playground' })).toBeVisible();
}

async function move(page: Page, keys: string[], seconds: number) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.evaluate((target) => new Promise<void>((resolve) => {
      let last: number | undefined;
      let elapsed = 0;
      function tick(now: number) {
        elapsed += last === undefined ? 0 : Math.min((now - last) / 1000, .1);
        last = now;
        if (elapsed >= target) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }), seconds);
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function approach(page: Page, key: string, label: string) {
  await page.keyboard.down(key);
  try { await expect(page.getByRole('button', { name: label, exact: true })).toBeEnabled({ timeout: 16_000 }); }
  finally { await page.keyboard.up(key); }
}

async function enterView(page: Page, view: '2.5D' | '3D Beta') {
  const button = page.getByRole('button', { name: view, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(canvas(page).locator('canvas')).toHaveCount(1);
}

async function collect(page: Page) {
  await move(page, ['KeyD'], 2);
  await approach(page, 'KeyW', 'Pick up the sun cube');
  await page.keyboard.press('KeyE');
  await expect(page.getByText('Sun cube in hand', { exact: true })).toBeVisible();
}

async function finish(page: Page) {
  await move(page, ['KeyA', 'KeyW'], .46);
  await approach(page, 'KeyW', 'Place the sun cube');
  await page.getByRole('button', { name: 'Place the sun cube', exact: true }).click();
  await expect(page.getByText('Walk through the gate to the overlook.', { exact: true })).toBeVisible();
  // Placement opens the gate at contact. Give the character time to finish the recovery.
  await move(page, [], .35);
  await move(page, ['KeyA'], .58);
  await page.keyboard.down('KeyW');
  try { await expect(page.getByText('Saltglass Gate opened', { exact: true })).toBeVisible({ timeout: 10_000 }); }
  finally { await page.keyboard.up('KeyW'); }
  await expect(page.getByText('Saltglass Gate opened', { exact: true })).toHaveCount(1);
}

test('saves a customized look and completes the same adventure in both views', async ({ page }) => {
  await newCharacter(page, true);
  await page.reload();
  await page.getByRole('link', { name: 'Edit Mukaeb' }).click();
  await expect(angle(page)).toHaveAttribute('data-appearance-key', appearanceKey);
  await expect(preview(page)).toHaveAttribute('data-preview-status', 'ready');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('link', { name: 'Playground' }).click();
  await enterView(page, '2.5D');
  await collect(page);
  await enterView(page, '3D Beta');
  await expect(page.getByText('Sun cube in hand', { exact: true })).toBeVisible();
  await enterView(page, '2.5D');
  await finish(page);

  await page.getByRole('button', { name: 'Play again' }).click();
  await enterView(page, '3D Beta');
  await collect(page);
  await finish(page);
});

test('keeps a narrow creator usable with WebGL disabled', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
      if (type.includes('webgl')) return null;
      return Reflect.apply(getContext, this, [type, options]);
    } as typeof getContext;
  });
  await page.goto('/#/create');
  await expect(preview(page)).toHaveAttribute('data-preview-status', 'unavailable');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(angle(page)).toHaveAttribute('data-preview-angle', '3.14');
  await page.getByRole('button', { name: 'Lavender', exact: true }).click();
  await expect(angle(page)).toHaveAttribute('data-appearance-key', /lavender/);
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflows).toBe(false);
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await finishFirstVisit(page);
  await expect(page.getByRole('link', { name: 'Playground' })).toBeVisible();
});
