import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'], y: ['KeyC', 'Space'] } as const;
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
    }, { label, attribute, direction, target, margin, key }, { timeout: 16_000 });
  } finally { await page.keyboard.up(key); }
}

async function use(page: Page, world: Locator, prompt: RegExp, key = 'KeyE') {
  await expect(world.getByRole('button', { name: prompt })).toBeEnabled();
  await page.keyboard.press(key);
}

async function enter(page: Page, spring: Locator, spillhouse: Locator) {
  await ready(spring);
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await page.keyboard.press('KeyF');
  await expect(spring).toHaveAttribute('data-ride', 'flight');
  await move(page, spring, 'y', 55);
  await move(page, spring, 'x', 95.6);
  await move(page, spring, 'z', 11.4);
  await page.keyboard.down('KeyC');
  try { await expect(spring).toHaveAttribute('data-ride', 'foot', { timeout: 12_000 }); }
  finally { await page.keyboard.up('KeyC'); }
  await move(page, spring, 'x', 95.6);
  await move(page, spring, 'z', 11.1);
  await use(page, spring, /Talk to Salma/);
  await page.getByRole('button', { name: 'Take Salma’s spillhouse order' }).click();
  await move(page, spring, 'x', 101.75);
  await move(page, spring, 'z', 7.95);
  await use(page, spring, /Enter Silt Crown Spillhouse/);
  await ready(spillhouse);
}

async function waitForProof(room: Locator, solved: number) {
  await expect(room).toHaveAttribute('data-solved', `${solved}`, { timeout: 15_000 });
  await expect(room).toHaveAttribute('data-phase', solved === 3 ? 'clear' : 'rig', { timeout: 4500 });
}

test('loads the splitter, keeps its checkpoint, then turns in the split-sweep allocation', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ tracked: 'wicker-gorge', marks: 137,
      progress: { 'wicker-gorge': 'done' }, flags: { gorgeAccepted: true, gorgeResolved: true, gorgeRefuge: true } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const spillhouse = page.getByRole('region', { name: 'Silt Crown world' });
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'silt-crown');
  await enter(page, spring, spillhouse);

  const x = (target: number) => move(page, spillhouse, 'x', target);
  const z = (target: number) => move(page, spillhouse, 'z', target);
  const order = (label: RegExp) => use(page, spillhouse, label, 'KeyK');
  const weight = async (rackX: number, railZ: number, material: 'stone' | 'ceramic') => {
    await z(10.78);
    await x(rackX);
    await use(page, spillhouse, new RegExp(`Lift ${material} ballast`));
    await expect(spillhouse).toHaveAttribute('data-load', /ashlar|clay|lintel/);
    await z(railZ);
    await use(page, spillhouse, new RegExp(`Set ${material} in the`));
  };

  await order(/Ask Jun/);
  await expect(spillhouse).toHaveAttribute('data-gate', 'public');
  await weight(0, 5, 'ceramic');
  await order(/Ask Safi/);
  await expect(spillhouse).toHaveAttribute('data-phase', 'tell');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(spillhouse);
  await waitForProof(spillhouse, 1);
  await expect(spillhouse.getByText(/1\/3 sweeps proved/)).toBeVisible();

  await page.reload();
  await ready(spring);
  await expect(spring.getByText(/Your secured sweeps are recorded/)).toBeVisible();
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await use(page, spring, /Enter Silt Crown Spillhouse/);
  await ready(spillhouse);
  await waitForProof(spillhouse, 1);
  await order(/Ask Jun/);
  await expect(spillhouse).toHaveAttribute('data-gate', 'public');
  await weight(0, 0, 'ceramic');
  await weight(4, 5, 'stone');
  await page.setViewportSize({ width: 390, height: 844 });
  const chock = spillhouse.getByRole('button', { name: /Chock this weight/ });
  await expect(chock).toBeInViewport();
  const touch = await page.context().newCDPSession(page);
  const at = (await chock.boundingBox())!;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
  await expect(spillhouse.getByText(/south rail chocked/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await order(/Ask Safi to call the middle rail/);
  await waitForProof(spillhouse, 2);
  await page.setViewportSize({ width: 1280, height: 800 });
  await weight(-4, -5, 'stone');
  await weight(0, 5, 'ceramic');
  await order(/Ask Safi to call the north rail/);
  await waitForProof(spillhouse, 3);
  await use(page, spillhouse, /Return to West Spring/);
  await ready(spring);
  await move(page, spring, 'x', 95.6);
  await move(page, spring, 'z', 10.6);
  await use(page, spring, /Talk to Salma/);
  await page.getByRole('button', { name: 'Open the growers’ holding pool' }).click();
  await expect(spring.getByText('Salma opened the teal draw. The growers’ pool is filling beside the ledger.')).toBeVisible();
  await expect(spring).toHaveAttribute('data-marks', '179');
  await spring.getByText(/Work crews ·/).click();
  await expect(spring.getByText('Wafa · Spillhouse Landing')).toBeVisible();
  await expect(spring.getByText(/Draw water for seedlings at the holding pool/)).toBeVisible();
});
