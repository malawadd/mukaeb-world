import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { SUPPLY_POINTS } from '../src/free-roam/sim/lifeLayout';

const world = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });

async function open(page: Page) {
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true }));
  }, defaultAppearance);
  await page.goto('/#/free-roam');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
}

async function view(page: Page, name: '2.5D' | '3D Beta') {
  const button = page.getByRole('button', { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
}

async function move(page: Page, axis: 'x' | 'z', destination: number) {
  const attribute = `data-player-${axis}`;
  const current = Number(await world(page).getAttribute(attribute));
  const sign = Math.sign(destination - current);
  if (Math.abs(current - destination) < .45) return;
  const key = axis === 'x' ? (sign > 0 ? 'KeyD' : 'KeyA') : (sign > 0 ? 'KeyS' : 'KeyW');
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ attribute, destination, sign }) => {
      const raw = document.querySelector(`[${attribute}]`)?.getAttribute(attribute);
      return raw != null && (destination - Number(raw)) * sign < .45;
    }, { attribute, destination, sign }, { timeout: 15_000 });
  } finally { await page.keyboard.up(key); }
}

test('orbits, uses camera-relative movement, and keeps the 3D heading after a view switch', async ({ page }) => {
  await open(page);
  await page.mouse.move(815, 400);
  await page.mouse.down();
  await page.mouse.move(590, 415, { steps: 5 });
  await page.mouse.up();
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '1.575');
  await expect(world(page)).toHaveAttribute('data-camera-pitch', '0.620');
  const original = Number(await world(page).getAttribute('data-player-x'));
  await page.keyboard.down('KeyW');
  try {
    await expect.poll(async () => Number(await world(page).getAttribute('data-player-x'))).toBeLessThan(original - 1.6);
  } finally { await page.keyboard.up('KeyW'); }
  expect(Math.abs(Number(await world(page).getAttribute('data-player-z')) - 15)).toBeLessThan(1.2);

  await view(page, '2.5D');
  await page.mouse.move(590, 415);
  await page.mouse.wheel(0, -190);
  await expect.poll(async () => Number(await world(page).getAttribute('data-camera-zoom'))).toBeLessThan(1);
  await view(page, '3D Beta');
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '1.575');
  await page.keyboard.press('Home');
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '0.000');
});

test('takes a supply crate and delivers it to the loading rack across a renderer switch', async ({ page }) => {
  await open(page);
  await move(page, 'x', SUPPLY_POINTS.spare.x);
  await move(page, 'z', SUPPLY_POINTS.spare.z + .55);
  await page.getByRole('button', { name: /pick up.*crate/i }).click();
  await expect(world(page)).toHaveAttribute('data-cargo', 'player');
  await view(page, '2.5D');
  await expect(world(page)).toHaveAttribute('data-cargo', 'player');
  await move(page, 'z', SUPPLY_POINTS.rack.z + .8);
  await move(page, 'x', SUPPLY_POINTS.rack.x + .25);
  await page.getByRole('button', { name: 'Load the supply rack', exact: true }).click();
  await expect(world(page)).not.toHaveAttribute('data-cargo', 'player');
  await expect(page.getByText('Take the crate to the shuttle rack.')).toBeHidden();
});

test.describe('touch camera', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('drags and pinches the camera at phone width', async ({ page }) => {
    await open(page);
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { id: number; x: number; y: number }[]) => (
      touch.send('Input.dispatchTouchEvent', { type, touchPoints })
    );
    await send('touchStart', [{ id: 1, x: 250, y: 440 }]);
    await send('touchMove', [{ id: 1, x: 167, y: 460 }]);
    await send('touchEnd', []);
    await expect.poll(async () => Number(await world(page).getAttribute('data-camera-yaw'))).toBeGreaterThan(.2);
    await send('touchStart', [{ id: 1, x: 160, y: 450 }, { id: 2, x: 224, y: 448 }]);
    await send('touchMove', [{ id: 1, x: 118, y: 448 }, { id: 2, x: 268, y: 450 }]);
    await send('touchEnd', []);
    await expect.poll(async () => Number(await world(page).getAttribute('data-camera-zoom'))).toBeLessThan(.95);
    await page.getByText('View & sound', { exact: true }).tap();
    await page.getByRole('checkbox', { name: 'Reduce scene motion' }).check();
    await page.getByRole('checkbox', { name: 'Mute sound' }).uncheck();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mukaeb-world:windscar-preferences:v1') ?? '{}')))
      .toMatchObject({ muted: false, reduced: true });
    await page.getByRole('button', { name: 'Center camera' }).tap();
    await expect(world(page)).toHaveAttribute('data-camera-yaw', '0.000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await touch.detach();
  });
});
