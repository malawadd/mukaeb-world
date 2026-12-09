import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const characterKey = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;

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

const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });

test('starts Razan’s commission, preserves a carried mirror across cameras, and resumes the paid freight work', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ progress: { undertow: 'done', ashglass: 'done',
    'orchard-below': 'done', 'lantern-spur': 'done' }, tracked: 'glass-loom', marks: 73,
  flags: { vaultResolved: true, kilnResolved: true, orchardResolved: true, lanternAccepted: true, lanternCleared: true, lanternResolved: true, lanternCrew: true },
  lanternCheckpoint: { room: 'matron', cleared: 3, dry: false, cargo: { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 100 } } })), characterKey);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const workshop = page.getByRole('region', { name: 'The Glass Loom world' });
  await ready(spring);
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  for (const [axis, value] of [['z', 55.70], ['x', 15.42], ['z', 47.02], ['x', 34.15], ['z', 37.75], ['x', 55.15],
    ['z', 26.65], ['x', 86.8], ['z', 39.4], ['x', 96.9], ['z', 40.65]] as const) await move(page, spring, axis, value);
  const work = async (room: Locator, label: RegExp) => {
    await expect(room.getByRole('button', { name: label })).toBeEnabled();
    await page.keyboard.press('KeyE');
  };
  await work(spring, /Talk to Razan/);
  await page.getByRole('button', { name: 'Take the daylight press commission' }).click();
  await move(page, spring, 'z', 35.72);
  await work(spring, /Enter The Glass Loom/);
  await ready(workshop);
  await expect(workshop).toHaveAttribute('data-phase', 'proof');
  await move(page, workshop, 'x', 7.0);
  await move(page, workshop, 'z', 3.65);
  await move(page, workshop, 'x', 8.65);
  await work(workshop, /Fit the amber test tile/);
  await expect(workshop).toHaveAttribute('data-phase', 'lift');
  await move(page, workshop, 'x', 7.1);
  await work(workshop, /Grip mirror/);
  await expect(workshop.getByText(/Holding north turn/)).toBeVisible();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(workshop);
  await expect(workshop.getByText(/Holding north turn/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(workshop.getByRole('group', { name: 'Movement controls' })).toBeVisible();
  const rotate = workshop.getByRole('button', { name: /Rotate the mirror/ });
  await expect(rotate).toBeInViewport();
  const at = (await rotate.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width * .5, y: at.y + at.height * .5 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
  await expect(workshop.getByText(/Holding west return/)).toBeVisible();
  await page.getByRole('button', { name: 'Leave Glass Loom' }).click();
  await ready(spring);
  await work(spring, /Enter The Glass Loom/);
  await ready(workshop);
  await expect(workshop).toHaveAttribute('data-phase', 'lift');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
