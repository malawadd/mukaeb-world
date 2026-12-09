import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });

async function move(page: Page, world: Locator, axis: keyof typeof axes, target: number) {
  const attribute = `data-player-${axis}`, label = await world.getAttribute('aria-label');
  const current = Number(await world.getAttribute(attribute)), margin = .22;
  const direction = Math.sign(target - current), key = axes[axis][Number(direction > 0)];
  if (Math.abs(target - current) <= margin) return;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, direction, target, margin, key }) => {
      const value = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      if (value == null || direction * (target - Number(value)) >= margin) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      return true;
    }, { label, attribute, direction, target, margin, key }, { timeout: 17_000 });
  } finally { await page.keyboard.up(key); }
}

async function reachGorgeYard(page: Page, spring: Locator) {
  for (const [axis, target] of [['z', 55.70], ['x', 15.42], ['z', 47.02], ['x', 34.15], ['z', 37.75],
    ['x', 55.15], ['z', 26.65], ['x', 76.1], ['z', 15.8], ['x', 77.87]] as const) await move(page, spring, axis, target);
}

async function enterGorge(page: Page, spring: Locator, gorge: Locator) {
  await move(page, spring, 'z', 10.5);
  await move(page, spring, 'x', 82.4);
  await expect(spring.getByRole('button', { name: /Enter Wicker Gorge/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await ready(gorge);
}

test('takes Suhail’s rescue order, keeps a moving windframe across the camera switch, and flares by touch', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ tracked: 'glass-loom', marks: 105,
    progress: { 'glass-loom': 'done' }, flags: { loomAccepted: true, loomCleared: true, loomResolved: true, loomPaired: true } })), profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const gorge = page.getByRole('region', { name: 'Wicker Gorge world' });
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'wicker-gorge');
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await reachGorgeYard(page, spring);
  await expect(spring.getByRole('button', { name: /Talk to Suhail/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Take the Wicker Gorge rescue' }).click();
  await enterGorge(page, spring, gorge);
  await expect(gorge).toHaveAttribute('data-phase', 'survey');
  await page.keyboard.press('KeyF');
  await expect(gorge).toHaveAttribute('data-ride', 'flight');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(gorge);
  await expect(gorge).toHaveAttribute('data-ride', 'flight');
  await page.setViewportSize({ width: 390, height: 844 });
  const flare = gorge.getByRole('button', { name: 'Flare' });
  await expect(flare).toBeInViewport();
  await expect(gorge.getByRole('group', { name: 'Flight steering' })).toBeVisible();
  const at = (await flare.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
  try {
    await expect.poll(async () => Number(await gorge.getAttribute('data-flare'))).toBeGreaterThan(0);
    await expect.poll(async () => Number(await gorge.getAttribute('data-flight-speed'))).toBeLessThan(6.4);
    await expect(gorge).toHaveAttribute('data-ride', 'flight');
  }
  finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('brings Azra and the record down in 2.5D, then dispatches Suhail’s express courier', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ tracked: 'wicker-gorge', marks: 105,
    progress: { 'glass-loom': 'done', 'wicker-gorge': 'gorge' },
    flags: { loomAccepted: true, loomCleared: true, loomResolved: true, loomPaired: true, gorgeAccepted: true },
    gorgeCheckpoint: { phase: 'return', surveyed: true, route: 'saddle', rider: 'secured', record: true, drops: 0, outcome: null } })), profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const gorge = page.getByRole('region', { name: 'Wicker Gorge world' });
  await ready(spring);
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await reachGorgeYard(page, spring);
  await enterGorge(page, spring, gorge);
  await expect(gorge).toHaveAttribute('data-location', 'notch');
  await gorge.getByRole('button', { name: /Ask Ramin to open/ }).click();
  await expect(gorge.getByText(/Ramin opened the catch net/)).toBeVisible();
  await page.keyboard.down('KeyS');
  await page.keyboard.down('KeyC');
  try {
    await page.keyboard.press('KeyF');
    await expect(gorge).toHaveAttribute('data-ride', 'flight');
    await page.waitForFunction(() => {
      const world = document.querySelector<HTMLElement>('[aria-label="Wicker Gorge world"]');
      if (!world || Number(world.dataset.playerY) > 20.3) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      return true;
    }, { timeout: 8000 });
    await expect(gorge).toHaveAttribute('data-location', 'depot', { timeout: 8000 });
    await expect(gorge).toHaveAttribute('data-drops', '0');
  } finally {
    await page.keyboard.up('KeyC');
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyS');
  }
  await move(page, gorge, 'z', -10);
  await expect(gorge.getByRole('button', { name: /Set the survey record/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(gorge.getByRole('button', { name: /Hand Azra over to the receiving crew/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(gorge).toHaveAttribute('data-cleared', 'true');
  await expect(gorge.getByText(/dispatch the express service/)).toBeVisible();
  await page.keyboard.press('KeyE');
  await ready(spring);
  await move(page, spring, 'x', 77.87);
  await move(page, spring, 'z', 14.8);
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Dispatch the first express courier' }).click();
  await expect(spring.getByText(/Suhail sent a courier with the first light order/)).toBeVisible();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).marks, profile)).toBe(143);
});
