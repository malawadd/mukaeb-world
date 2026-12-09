import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;

async function walk(page: Page, world: Locator, axis: keyof typeof axes, target: number) {
  const label = await world.getAttribute('aria-label'), attribute = `data-player-${axis}`;
  const start = Number(await world.getAttribute(attribute)), direction = Math.sign(target - start), margin = .20;
  const key = axes[axis][Number(direction > 0)];
  if (Math.abs(target - start) <= margin) return;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, target, direction, margin, key }) => {
      const found = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      if (found === null || found === undefined || direction * (target - Number(found)) > margin) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      return true;
    }, { label, attribute, target, direction, margin, key }, { timeout: 18_000 });
  } finally { await page.keyboard.up(key); }
}

async function use(page: Page, world: Locator, label: RegExp, key: 'KeyE' | 'KeyJ' | 'KeyK' = 'KeyE') {
  await expect(world.getByRole('button', { name: label })).toBeEnabled();
  await page.keyboard.press(key);
}

test('carries a First Draw tray through Hollow Bell, resumes the route and issues the lot', async ({ page }) => {
  test.setTimeout(175_000);
  await page.addInitScript(key => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: 'hollow-bell', marks: 245, progress: { 'first-light': 'done',
      'first-draw': 'done', 'hollow-bell': 'grotto' }, flags: { marshGrowers: true, marshResolved: true, firstDrawCommissioned: true,
      hollowAccepted: true }, hollowCheckpoint: { phase: 'carry' } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' }), room = page.getByRole('region', { name: 'Hollow Bell Grotto world' });
  const overhead = () => page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await overhead();
  await ready(spring);
  await use(page, spring, /Enter Hollow Bell Grotto/);
  await ready(room);
  await expect(room).toHaveAttribute('data-phase', 'carry');
  const x = (to: number) => walk(page, room, 'x', to), z = (to: number) => walk(page, room, 'z', to);
  await z(7.15);
  await use(page, room, /Take the clean starter tray/);
  await x(-5.95);
  await z(-.8);
  await expect(room).toHaveAttribute('data-phase', 'pair');
  await expect(room).toHaveAttribute('data-route', 'west');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).hollowCheckpoint?.phase, profile)).toBe('pair');

  await page.reload();
  await ready(spring);
  await overhead();
  await ready(spring);
  await use(page, spring, /Enter Hollow Bell Grotto/);
  await ready(room);
  await expect(room).toHaveAttribute('data-phase', 'pair');
  await x(-7.25);
  await use(page, room, /Recover the stock/);
  await z(-9.9);
  await x(-4);
  await use(page, room, /Set stock at the west bed/);
  await use(page, room, /Send tender to west glass/, 'KeyK');
  await expect(room.getByText(/West glass shaded/)).toBeVisible({ timeout: 8000 });
  await x(-7.55);
  await z(-8.75);
  await use(page, room, /Ring the west bell/, 'KeyJ');
  await expect(room).toHaveAttribute('data-phase', 'return', { timeout: 18_000 });
  await expect(room).toHaveAttribute('data-visits', '2');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(room);
  await expect(room).toHaveAttribute('data-phase', 'return');
  await overhead();
  await ready(room);
  await x(-4);
  await z(-9.95);
  await use(page, room, /Collect the matured lot/);
  await x(-5.95);
  await z(7.4);
  await x(0);
  await z(10.9);
  await use(page, room, /Set the matured lot on the desk/);
  await expect(room).toHaveAttribute('data-phase', 'clear');
  await use(page, room, /Return to West Spring/);
  await ready(spring);
  await walk(page, spring, 'z', 2.96);
  await walk(page, spring, 'x', 105.98);
  await use(page, spring, /Talk to Talya/);
  await page.getByRole('button', { name: 'Pack the seed for local trade' }).click();
  await expect(spring).toHaveAttribute('data-marks', '291');
  await spring.getByText(/Work crews ·/).click();
  await expect(spring.getByText('Omar · Dusk Loading Table')).toBeVisible();
  await page.reload();
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'threadglass-archive');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).progress['hollow-bell'], profile)).toBe('done');
  await expect(spring).toHaveAttribute('data-marks', '291');
});
