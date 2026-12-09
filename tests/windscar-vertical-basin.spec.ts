import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { SPINE_SURFACES } from '../src/free-roam/sim/spineSurfaces';

const world = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });
const roof = SPINE_SURFACES.find(({ id }) => id === 'court-roof-west')!;
const roofEast = SPINE_SURFACES.find(({ id }) => id === 'court-roof-east')!;
const bridge = SPINE_SURFACES.find(({ id }) => id === 'canyon-skybridge')!;
const keys = { x: ['ArrowLeft', 'ArrowRight'], y: ['KeyC', 'Space'], z: ['ArrowUp', 'ArrowDown'] };
type Axis = keyof typeof keys;

async function open(page: Page) {
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true }));
  }, defaultAppearance);
  await page.goto('/#/free-roam');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
}

async function held(page: Page, key: string, until: () => Promise<void>) {
  await page.keyboard.down(key);
  try { await until(); } finally { await page.keyboard.up(key); }
}

const position = async (page: Page, axis: Axis) => Number(await world(page).getAttribute(`data-player-${axis}`));

async function move(page: Page, axis: Axis, destination: number, margin = .35) {
  const from = await position(page, axis);
  if (Math.abs(from - destination) <= margin) return;
  const direction = Math.sign(destination - from);
  await held(page, keys[axis][Number(direction > 0)], async () => {
    await page.waitForFunction(({ axis, destination, margin, direction }) => {
      const value = document.querySelector('[aria-label="Free Roam world"]')?.getAttribute(`data-player-${axis}`);
      return value != null && direction * (destination - Number(value)) <= margin;
    }, { axis, destination, margin, direction }, { timeout: 17_000 });
  });
}

async function view(page: Page, label: '3D Beta' | '2.5D') {
  const button = page.getByRole('button', { name: label, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await expect(world(page).locator('canvas')).toHaveCount(1);
}

async function land(page: Page) {
  await held(page, 'KeyC', async () => {
    await expect(world(page)).toHaveAttribute('data-ride', 'foot', { timeout: 12_000 });
  });
}

async function launch(page: Page) {
  await page.getByRole('button', { name: 'Fly', exact: true }).click();
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
}

test('reaches the court roof on foot and keeps the upper route after switching renderers', async ({ page }) => {
  await open(page);
  await move(page, 'x', -9);
  await move(page, 'z', 24);
  await move(page, 'x', roof.x);
  await move(page, 'z', roof.z);
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');
  await expect.poll(() => position(page, 'y')).toBeCloseTo(roof.y, 1);
  await view(page, '2.5D');
  await move(page, 'x', roofEast.x);
  await expect.poll(() => position(page, 'y')).toBeCloseTo(roofEast.y, 1);
  await launch(page);
  await view(page, '3D Beta');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  await land(page);
  await expect.poll(() => position(page, 'y')).toBeCloseTo(roofEast.y, 1);
});

test('walks under the canyon bridge and lands above the same area in the other renderer', async ({ page }) => {
  await open(page);
  await launch(page);
  await move(page, 'y', 25);
  await move(page, 'x', 25.8);
  await move(page, 'z', -30.8);
  await land(page);
  await move(page, 'z', bridge.z);
  expect(await position(page, 'y')).toBeLessThan(bridge.y - 3);
  await view(page, '2.5D');
  expect(await position(page, 'y')).toBeLessThan(bridge.y - 3);

  await move(page, 'z', -30.8);
  await launch(page);
  await move(page, 'y', bridge.y + 8);
  await move(page, 'x', bridge.x);
  // Release the flight key on the near half of the deck to allow for HUD sampling latency.
  await move(page, 'z', bridge.z, .85);
  await land(page);
  await expect.poll(() => position(page, 'y')).toBeCloseTo(bridge.y, 1);
  await view(page, '3D Beta');
  await expect.poll(() => position(page, 'y')).toBeCloseTo(bridge.y, 1);
});

test('keeps the roof tender reachable and retains the conversation under Dense load', async ({ page }) => {
  await open(page);
  const performance = page.locator('summary[aria-label="Performance"]');
  const visible = page.getByText(/^Visible \d+ cells/);
  const actors = async () => Number((await visible.innerText()).match(/(\d+) actors/)?.[1] ?? 0);
  await performance.click();
  await expect.poll(actors).toBeGreaterThan(0);
  const baseline = await actors();
  await page.getByLabel('Stress load').selectOption('dense');
  await expect.poll(actors).toBeGreaterThan(baseline);
  await performance.click();

  await launch(page);
  await move(page, 'y', 18);
  await move(page, 'x', roof.x, .85);
  await move(page, 'z', roof.z, .85);
  await land(page);
  await expect.poll(() => position(page, 'y')).toBeCloseTo(roof.y, 1);
  await move(page, 'x', roof.x);
  await move(page, 'z', roof.z + 2.4);
  const talk = page.getByRole('button', { name: 'Talk to Layla', exact: true });
  await expect(talk).toBeEnabled({ timeout: 14_000 });
  await talk.click();
  const response = page.getByText('Dyers send orders by ribbon spool.', { exact: false });
  await expect(response).toBeVisible();
  await view(page, '2.5D');
  await expect(response).toBeVisible();
  await expect.poll(() => position(page, 'y')).toBeCloseTo(roof.y, 1);
  await page.getByRole('button', { name: 'Close conversation', exact: true }).click();
  await expect(response).toBeHidden();
  await performance.click();
  await expect(page.getByLabel('Stress load')).toHaveValue('dense');
});

test.describe('phone flight controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('ascends by touch and preserves elevation across the view switch', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Fly', exact: true }).tap();
    await expect(world(page)).toHaveAttribute('data-ride', 'flight');
    const ascend = page.getByRole('button', { name: /ascend/i });
    await expect(ascend).toBeInViewport({ ratio: 1 });
    const bounds = await ascend.boundingBox();
    if (!bounds) throw new Error('Ascend must have a touch target.');
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
      ] });
      await expect.poll(() => position(page, 'y')).toBeGreaterThan(5);
    } finally {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await touch.detach();
    }
    await page.getByRole('button', { name: '2.5D', exact: true }).tap();
    await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
    await expect(world(page)).toHaveAttribute('data-ride', 'flight');
    expect(await position(page, 'y')).toBeGreaterThan(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
