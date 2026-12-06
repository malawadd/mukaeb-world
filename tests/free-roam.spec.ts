import { expect, test, type Locator, type Page } from '@playwright/test';
import { NPCS, POINTS, SHUTTLE_STOPS } from '../src/free-roam/sim/layout';

const world = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });
const appearance = {
  version: 1, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender',
  faceStyleId: 'serious', eyeStyleId: 'sparkle', markingId: 'scar',
};

async function openBasin(page: Page) {
  await page.addInitScript((saved) => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved)), appearance);
  await page.goto('/');
  await page.getByRole('link', { name: 'Free Roam', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Windscar Basin' })).toBeVisible();
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
}

async function switchView(page: Page, view: '2.5D' | '3D Beta') {
  const button = page.getByRole('button', { name: view, exact: true });
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(world(page).locator('canvas')).toHaveCount(1);
}

async function hold(page: Page, keys: string[], until: () => Promise<unknown>) {
  for (const key of keys) await page.keyboard.down(key);
  try { await until(); }
  finally { for (const key of keys) await page.keyboard.up(key); }
}

async function moveAxis(page: Page, axis: 'x' | 'y' | 'z', target: number, buffer = .35) {
  const attribute = `data-player-${axis}`;
  const from = Number(await world(page).getAttribute(attribute));
  const sign = Math.sign(target - from);
  if (Math.abs(target - from) <= buffer) return;
  const keys = { x: ['ArrowLeft', 'ArrowRight'], y: ['KeyC', 'Space'], z: ['ArrowUp', 'ArrowDown'] };
  await hold(page, [keys[axis][sign < 0 ? 0 : 1]], () => page.waitForFunction(({ attribute, target, sign, buffer }) => {
    const current = document.querySelector(`[${attribute}]`)?.getAttribute(attribute);
    return current !== undefined && current !== null && sign * (target - Number(current)) <= buffer;
  }, { attribute, target, sign, buffer }, { timeout: 19_000 }));
}

async function action(page: Page, name: string | RegExp) {
  const button = page.getByRole('button', { name });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  await page.keyboard.press('KeyE');
}

test('keeps Nima’s conversation open while switching both views', async ({ page }) => {
  await openBasin(page);
  const stablehand = NPCS.find(({ id }) => id === 'stablehand')!;
  await moveAxis(page, 'x', stablehand.x - .9);
  await moveAxis(page, 'z', stablehand.z + .8);
  await action(page, /talk.*nima/i);

  const dialogue = page.getByText(stablehand.lines, { exact: true });
  await expect(dialogue).toBeVisible();
  const position = await world(page).evaluate((surface) => (
    ['data-player-x', 'data-player-y', 'data-player-z'].map((axis) => surface.getAttribute(axis))
  ));
  for (const view of ['2.5D', '3D Beta'] as const) {
    await switchView(page, view);
    await expect(dialogue).toBeVisible();
    for (const [index, axis] of ['x', 'y', 'z'].entries()) {
      await expect(world(page)).toHaveAttribute(`data-player-${axis}`, position[index]!);
    }
  }
  await page.keyboard.press('Escape');
  await expect(dialogue).toBeHidden();
});

test('shares dialogue, horse, cart and flight across the two views', async ({ page }) => {
  await openBasin(page);
  const stablehand = NPCS.find(({ id }) => id === 'stablehand')!;
  await moveAxis(page, 'x', stablehand.x - .9);
  await moveAxis(page, 'z', stablehand.z + .8);
  await action(page, /talk.*nima/i);
  await expect(page.getByText(stablehand.lines)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(stablehand.lines)).toBeHidden();
  await hold(page, ['Shift', 'ArrowRight'], () => expect(world(page)).toHaveAttribute('data-gait', 'run'));
  await moveAxis(page, 'x', POINTS.horse.x - .8);
  await action(page, /mount horse/i);
  await expect(world(page)).toHaveAttribute('data-ride', 'horse');
  await hold(page, ['Shift', 'ArrowDown'], async () => {
    await expect(world(page)).toHaveAttribute('data-gait', 'run');
    await switchView(page, '2.5D');
    await expect(world(page)).toHaveAttribute('data-gait', 'run');
  });
  await expect(world(page)).toHaveAttribute('data-ride', 'horse');
  await action(page, /dismount/i);
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');

  await moveAxis(page, 'z', POINTS.cart.z + 1.25);
  await moveAxis(page, 'x', POINTS.cart.x - .7);
  await action(page, /drive.*cart/i);
  await expect(world(page)).toHaveAttribute('data-ride', 'driver');
  const start = Number(await world(page).getAttribute('data-player-z'));
  await moveAxis(page, 'z', start + 3);
  await switchView(page, '3D Beta');
  await expect(world(page)).toHaveAttribute('data-ride', 'driver');
  await action(page, 'Leave the reins');
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');

  await page.keyboard.press('KeyF');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  await moveAxis(page, 'y', 8);
  await switchView(page, '2.5D');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  expect(Number(await world(page).getAttribute('data-player-y'))).toBeGreaterThan(6);
  await hold(page, ['KeyC'], () => expect(world(page)).toHaveAttribute('data-ride', 'foot'));
  await world(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(world(page)).toHaveAttribute('data-graphics', 'unavailable');
  await switchView(page, '3D Beta');
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');
});

test('retains a cleared cistern prop and applies a new look on re-entry', async ({ page }) => {
  await openBasin(page);
  await page.keyboard.press('KeyF');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  await moveAxis(page, 'y', 23);
  await moveAxis(page, 'x', POINTS.portal.x, .8);
  await moveAxis(page, 'z', POINTS.portal.z + 3.8);
  await hold(page, ['KeyC'], () => expect(world(page)).toHaveAttribute('data-ride', 'foot'));
  await moveAxis(page, 'z', POINTS.portal.z + 1.1);
  await action(page, 'Enter Amber Cistern');
  await expect(world(page)).toHaveAttribute('data-zone', 'cistern');
  await moveAxis(page, 'z', 13.45);
  await page.keyboard.press('KeyJ');
  await expect(world(page)).toHaveAttribute('data-broken', '1');
  await switchView(page, '2.5D');
  await expect(world(page)).toHaveAttribute('data-zone', 'cistern');
  await expect(world(page)).toHaveAttribute('data-broken', '1');
  await moveAxis(page, 'z', POINTS.dungeonExit.z - 1.3);
  await action(page, 'Return to Windscar Basin');
  await expect(world(page)).toHaveAttribute('data-zone', 'basin');
  const settings = page.getByText('View & sound', { exact: true });
  await settings.click();
  await page.getByText('Environment', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Preset', exact: true }).selectOption('honey');
  await expect(world(page)).toHaveAttribute('data-environment', 'honey:honey:honey:live');
  await settings.click();
  await moveAxis(page, 'z', POINTS.portal.z + 1.2);
  await action(page, 'Enter Amber Cistern');
  await expect(world(page)).toHaveAttribute('data-zone', 'cistern');
  await expect(world(page)).toHaveAttribute('data-environment', 'honey:honey:honey:live');
  await expect(world(page)).toHaveAttribute('data-broken', '1');
});

test('stopping a renderer comparison keeps partial results and restores the player', async ({ page }) => {
  await openBasin(page);
  await moveAxis(page, 'z', POINTS.spawn.z + 3);
  const stoppedAt = Number(await world(page).getAttribute('data-player-z'));
  await page.locator('summary[aria-label="Performance"]').click();
  await page.getByLabel('Stress load').selectOption('busy');
  await page.getByRole('button', { name: 'Run Comparison' }).click();
  await expect(world(page)).toHaveAttribute('data-ride', 'driver');
  await page.getByRole('button', { name: 'Stop Comparison' }).click();
  await expect(page.getByRole('region', { name: 'Comparison results' })).toContainText('Partial');
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');
  expect(Math.abs(Number(await world(page).getAttribute('data-player-z')) - stoppedAt)).toBeLessThan(1);
});

async function holdTouch(page: Page, button: Locator, until: () => Promise<unknown>) {
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = await button.boundingBox();
  if (!box) throw new Error('The touch action is not visible.');
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  try { await until(); }
  finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
}

test.describe('mobile touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('boards the shuttle and keeps its passenger seat when changing views', async ({ page }) => {
    await openBasin(page);
    const stop = SHUTTLE_STOPS[0];
    const cross = (axis: 'x' | 'z', limit: number) => page.waitForFunction(({ axis, limit }) => {
      const value = document.querySelector(`[data-player-${axis}]`)?.getAttribute(`data-player-${axis}`);
      return value != null && Number(value) <= limit;
    }, { axis, limit });
    await holdTouch(page, page.getByRole('button', { name: 'Move left' }), () => cross('x', stop.x + 1.1));
    await holdTouch(page, page.getByRole('button', { name: 'Move up' }), () => cross('z', stop.z + 1.65));
    const board = page.getByRole('button', { name: 'Board shuttle cart' });
    await board.tap({ timeout: 15_000 });
    await expect(world(page)).toHaveAttribute('data-ride', 'passenger');
    await switchView(page, '2.5D');
    await expect(world(page)).toHaveAttribute('data-ride', 'passenger');
    await page.getByRole('button', { name: 'Get off the cart' }).tap({ timeout: 35_000 });
    await expect(world(page)).toHaveAttribute('data-ride', 'foot');

    await page.getByRole('button', { name: 'Fly', exact: true }).tap();
    await expect(world(page)).toHaveAttribute('data-ride', 'flight');
    await holdTouch(page, page.getByRole('button', { name: 'Ascend' }), () => expect.poll(async () => Number(await world(page).getAttribute('data-player-y'))).toBeGreaterThan(2));
    await holdTouch(page, page.getByRole('button', { name: 'Descend' }), () => expect(world(page)).toHaveAttribute('data-ride', 'foot'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
