import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';
import { createFixtureStoryCertificate, fixtureStoryCertificatePolicy, type StorySlot } from '../src/story/model';

const storageKey = 'mukaeb-world:story-slots:v3';
const appearance = { ...defaultAppearance, skinToneId: 'mint' } as const;
const { termsVersion, termsDigest } = fixtureStoryCertificatePolicy;
const certificate = createFixtureStoryCertificate({ displayName: 'Neri', label: 'neri-of-the-court', termsVersion, termsDigest });
const neighbor: StorySlot = { slot: 2, saveId: 'other-market-slot', appearance: defaultAppearance, stage: 'opening' };
const market = (page: Page) => page.getByRole('region', { name: 'Caravan Exchange square' });
const basin = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const checkpoint = (page: Page, stage: string) => expect(page.locator('[data-story-checkpoint]')).toHaveAttribute('data-story-checkpoint', stage);

test.use({ reducedMotion: 'reduce' });

async function seedSlot(page: Page, stage: 'tutorial-complete' | 'open-world' = 'tutorial-complete') {
  const client = await page.request.get('/@vite/client');
  test.skip(!client.headers()['content-type']?.includes('javascript'), 'The traversal test uses isolated browser story slots.');
  const selected: StorySlot = { slot: 1, saveId: 'market-slot', appearance, stage, certificate };
  await page.addInitScript(({ key, slots }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 3, slots }));
  }, { key: storageKey, slots: [selected, neighbor] });
  return selected;
}

function readSlots(page: Page): Promise<StorySlot[]> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).slots, storageKey);
}

async function walkAxis(world: Locator, attribute: string, target: number, keys: [string, string]) {
  const offset = target - Number(await world.getAttribute(attribute));
  if (Math.abs(offset) <= .25) return;
  const sign = Math.sign(offset);
  const key = sign < 0 ? keys[0] : keys[1];
  await world.page().keyboard.down(key);
  try {
    await expect.poll(async () => sign * (Number(await world.getAttribute(attribute)) - target), {
      timeout: 7_000, intervals: [40],
    }).toBeGreaterThanOrEqual(-.15);
  } finally { await world.page().keyboard.up(key); }
}

const marketPlayer = (page: Page) => market(page).locator('[data-market-x]');
const marketX = (page: Page, x: number) => walkAxis(marketPlayer(page), 'data-market-x', x, ['a', 'd']);
const marketZ = (page: Page, z: number) => walkAxis(marketPlayer(page), 'data-market-z', z, ['w', 's']);
const basinX = (page: Page, x: number) => walkAxis(basin(page), 'data-player-x', x, ['a', 'd']);
const basinZ = (page: Page, z: number) => walkAxis(basin(page), 'data-player-z', z, ['w', 's']);

async function meet(page: Page, vendor: string) {
  await expect(button(page, new RegExp(`^Talk to ${vendor}\\b`))).toBeEnabled();
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: vendor, exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function rejectNextSave(page: Page) {
  await page.evaluate((key) => {
    const locks = navigator.locks;
    const original = locks.request;
    locks.request = new Proxy(original, {
      apply(target, receiver, args) {
        if (args[0] !== key) return Reflect.apply(target, receiver, args);
        locks.request = original;
        return Promise.reject(new DOMException('Temporarily unavailable', 'AbortError'));
      },
    });
  }, storageKey);
}

async function walkWithTouch(page: Page, pad: Locator, reached: () => Promise<unknown>) {
  const box = await pad.boundingBox();
  expect(box).not.toBeNull();
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }],
    });
    try { await reached(); }
    finally { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  } finally { await session.detach(); }
}

test('visits the three vendors, retries the unlock, and keeps the basin visit through two market trips', async ({ page }) => {
  const saved = await seedSlot(page);
  const marketCalls: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/market')) marketCalls.push(request.url());
  });
  await page.goto('/#/story/1');
  await checkpoint(page, 'tutorial-complete');
  await expect(market(page)).toHaveAttribute('data-appearance-key', appearanceKey(appearance));
  await button(page, '2.5D').click();
  await expect(market(page)).toHaveAttribute('data-market-view', 'overhead');
  await expect(market(page)).toHaveAttribute('data-graphics', 'ready');
  await marketX(page, -8.9);
  await marketZ(page, 7.3);
  await (await meet(page, 'Caravan Stall')).getByRole('button', { name: 'Continue tour' }).click();

  await marketX(page, -11.45);
  await marketZ(page, -2.4);
  await marketX(page, -8.35);
  await (await meet(page, 'Glasswind Outfitter')).getByRole('button', { name: 'Continue tour' }).click();

  await marketX(page, -6.15);
  await marketZ(page, -.35);
  await marketX(page, 6.6);
  const lastVendor = await meet(page, 'Windscar Provisioner');
  await rejectNextSave(page);
  await lastVendor.getByRole('button', { name: 'Explore Windscar Basin' }).click();
  await expect(lastVendor.getByRole('alert')).toBeVisible();
  expect(await readSlots(page)).toEqual([saved, neighbor]);
  await lastVendor.getByRole('button', { name: 'Retry save' }).click();

  await checkpoint(page, 'open-world');
  await expect(basin(page)).toHaveAttribute('data-graphics', 'ready');
  await expect(basin(page)).toHaveAttribute('data-appearance-key', appearanceKey(appearance));
  await expect(market(page)).toHaveCount(0);
  await basinX(page, -14.6);
  await basinZ(page, 10.8);
  await button(page, /^Collect Saffron Bobbin\b/).click({ timeout: 12_000 });
  await expect(basin(page)).toHaveAttribute('data-field-finds', '1');
  await basinZ(page, 15);
  await basinX(page, -4);
  await basinZ(page, 18.65);

  for (let trip = 0; trip < 2; trip++) {
    const gate = button(page, /^Enter Caravan Exchange\b/);
    await expect(gate).toBeEnabled();
    const beforeYaw = await basin(page).getAttribute('data-camera-yaw');
    await page.keyboard.press('q');
    await expect(basin(page)).not.toHaveAttribute('data-camera-yaw', beforeYaw!);
    const yaw = await basin(page).getAttribute('data-camera-yaw');
    if (trip === 0) await page.keyboard.press('e');
    else await gate.click();
    await expect(market(page)).toHaveAttribute('data-market-mode', 'revisit');
    await expect(market(page)).toHaveAttribute('data-graphics', 'ready');
    await expect(basin(page)).toHaveCount(0);
    await marketZ(page, 11.9);
    await button(page, /^Return to Windscar Basin\b/).click();
    await expect(basin(page)).toHaveAttribute('data-graphics', 'ready');
    await expect(basin(page)).toHaveAttribute('data-field-finds', '1');
    await expect(basin(page)).toHaveAttribute('data-camera-yaw', yaw!);
    await expect(basin(page)).toHaveAttribute('data-player-z', '15.00');
    if (trip === 0) {
      await page.keyboard.press('Home');
      await expect(basin(page)).toHaveAttribute('data-camera-yaw', '0.000');
      await basinZ(page, 18.65);
    }
  }

  await page.reload();
  await checkpoint(page, 'open-world');
  await expect(basin(page)).toHaveAttribute('data-field-finds', '0');
  expect(await readSlots(page)).toEqual([{ ...saved, stage: 'open-world' }, neighbor]);
  expect(marketCalls).toEqual([]);
  await button(page, 'Return to save slots').click();
  await expect(page.getByRole('article', { name: 'Slot 1' })).toContainText('Windscar Basin');
  await expect(page.getByRole('article', { name: 'Slot 2' })).toContainText('A Light in the Court');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('keeps the first market visit playable when graphics cannot start', async ({ page }) => {
    await seedSlot(page);
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = new Proxy(original, {
        apply(target, receiver, args) {
          if (String(args[0]).startsWith('webgl')) return null;
          return Reflect.apply(target, receiver, args);
        },
      });
    });
    await page.goto('/#/story/1');
    await expect(button(page, 'Retry view')).toBeVisible();
    await button(page, 'Read the tour').tap();
    await expect(page.getByText('Caravan Stall', { exact: true })).toBeVisible();
    await button(page, 'Continue tour').tap();
    await expect(page.getByText('Glasswind Outfitter', { exact: true })).toBeVisible();
    await button(page, 'Continue tour').tap();
    await expect(page.getByText('Windscar Provisioner', { exact: true })).toBeVisible();
    await button(page, 'Explore Windscar Basin').tap();
    await checkpoint(page, 'open-world');
    await expect(button(page, 'Return to save slots')).toBeVisible();
  });

  test('walks through both gates using the touch controls', async ({ page }) => {
    await seedSlot(page, 'open-world');
    await page.goto('/#/story/1');
    await expect(basin(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
    const enter = button(page, /^Enter Caravan Exchange\b/);
    await walkWithTouch(page, button(page, 'Move down'), () => expect(enter).toBeEnabled());
    await enter.tap();
    await expect(market(page)).toHaveAttribute('data-market-mode', 'revisit');
    await button(page, '2.5D').tap();
    await expect(market(page)).toHaveAttribute('data-market-view', 'overhead');
    await expect(market(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
    const exit = button(page, 'Return to Windscar Basin');
    await walkWithTouch(page, button(page, 'Move down'), () => expect(exit).toBeEnabled());
    await exit.tap();
    await expect(basin(page)).toHaveAttribute('data-player-z', '15.00');
    await expect(basin(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  });
});
