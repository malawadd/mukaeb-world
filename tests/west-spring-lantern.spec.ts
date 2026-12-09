import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const characterKey = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;

async function move(page: Page, world: Locator, axis: keyof typeof axes, target: number) {
  const attribute = `data-player-${axis}`, label = await world.getAttribute('aria-label');
  const current = Number(await world.getAttribute(attribute)), margin = .25;
  if (Math.abs(target - current) <= margin) return;
  const direction = Math.sign(target - current), key = axes[axis][Number(direction > 0)];
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, direction, target, margin }) => {
      const value = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      return value != null && direction * (target - Number(value)) < margin;
    }, { label, attribute, direction, target, margin }, { timeout: 19_000 });
  } finally { await page.keyboard.up(key); }
}

const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });
const progress = (world: Locator) => world.getAttribute('data-rail-progress').then(Number);

async function driveByTouch(page: Page, world: Locator) {
  await page.setViewportSize({ width: 390, height: 844 });
  const drive = world.getByRole('button', { name: 'Drive forward' });
  const brake = world.getByRole('button', { name: 'Brake or reverse' });
  await expect(drive).toBeVisible();
  await expect(brake).toBeVisible();
  await world.getByRole('button', { name: /Release handbrake/ }).click();
  const at = (await drive.boundingBox())!;
  const before = await progress(world);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
  try { await expect.poll(() => progress(world)).toBeGreaterThan(before + .4); }
  finally {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }
  await expect(world.getByRole('button', { name: /Set handbrake/ })).toBeInViewport();
}

test('accepts Hadi’s order and keeps the occupied tram and cargo through a camera switch', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ progress: { undertow: 'done', ashglass: 'done', 'orchard-below': 'done' },
    tracked: 'lantern-spur', marks: 49, flags: { vaultResolved: true, kilnResolved: true, orchardResolved: true, orchardReserve: true } })), characterKey);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const signal = page.getByRole('region', { name: 'The Lantern Spur world' });
  await ready(spring);
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await move(page, spring, 'z', 55.7);
  await move(page, spring, 'x', 15.5);
  await move(page, spring, 'z', 47.05);
  await move(page, spring, 'x', 17.6);
  await expect(spring.getByRole('button', { name: /Talk to Hadi/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Take the Lantern Spur shipment' }).click();
  await move(page, spring, 'x', 15.5);
  await move(page, spring, 'z', 55.7);
  await move(page, spring, 'x', 18.9);
  await expect(spring.getByRole('button', { name: /Enter The Lantern Spur/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await ready(signal);
  await expect(signal).toHaveAttribute('data-room', 'yard');
  async function interact(label: RegExp) {
    await expect(signal.getByRole('button', { name: label })).toBeEnabled();
    await page.keyboard.press('KeyE');
  }
  await move(page, signal, 'x', -4.1);
  await move(page, signal, 'z', 12.22);
  await interact(/Lift kiln seals/);
  await move(page, signal, 'x', -1.7);
  await move(page, signal, 'z', 11.67);
  await interact(/Set kiln seals in the/);
  await move(page, signal, 'z', 13.22);
  await move(page, signal, 'x', 4.03);
  await move(page, signal, 'z', 12.22);
  await interact(/Lift rootstock tray/);
  await move(page, signal, 'x', 1.72);
  await move(page, signal, 'z', 11.67);
  await interact(/Set rootstock tray in the/);
  await expect(signal.getByRole('button', { name: /Lash the trays/ })).toBeEnabled();
  await page.keyboard.press('KeyJ');
  await interact(/Board the tram/);
  await expect(signal).toHaveAttribute('data-ride', 'driver');
  await page.keyboard.down('KeyW');
  try { await expect.poll(() => progress(signal)).toBeGreaterThan(1.1); }
  finally { await page.keyboard.up('KeyW'); }
  await page.keyboard.press('KeyJ');
  await expect(signal.getByRole('button', { name: /Release handbrake/ })).toBeEnabled();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(signal);
  await expect(signal).toHaveAttribute('data-ride', 'driver');
  await expect(signal).toHaveAttribute('data-condition', '100');
  await expect(signal.getByText(/2\/2 packages/)).toBeVisible();
  await expect.poll(() => progress(signal)).toBeGreaterThan(1.1);
  await driveByTouch(page, signal);
});
