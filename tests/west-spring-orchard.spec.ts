import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const characterKey = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], y: ['KeyC', 'Space'], z: ['KeyW', 'KeyS'] } as const;

async function move(page: Page, world: Locator, axis: keyof typeof axes, target: number, margin = .32) {
  const attribute = `data-player-${axis}`;
  const current = Number(await world.getAttribute(attribute));
  if (Math.abs(target - current) <= margin) return;
  const direction = Math.sign(target - current), key = axes[axis][Number(direction > 0)];
  const label = await world.getAttribute('aria-label');
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, direction, target, margin }) => {
      const raw = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      return raw != null && direction * (target - Number(raw)) < margin;
    }, { label, attribute, direction, target, margin }, { timeout: 17_000 });
  } finally { await page.keyboard.up(key); }
}

async function ready(world: Locator) {
  await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 27_000 });
}

async function landAtNahla(page: Page, spring: Locator) {
  await page.keyboard.press('KeyF');
  await expect(spring).toHaveAttribute('data-ride', 'flight');
  await move(page, spring, 'y', 55);
  await move(page, spring, 'x', 44.55);
  await move(page, spring, 'z', 27.9);
  await page.keyboard.down('KeyC');
  try { await expect(spring).toHaveAttribute('data-ride', 'foot', { timeout: 16_000 }); }
  finally { await page.keyboard.up('KeyC'); }
  await move(page, spring, 'z', 24.55);
}

test('takes Nahla’s order, carries a load across the bank, and resumes the marked chamber after re-entry', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(key => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ progress: { undertow: 'done', ashglass: 'done' }, tracked: 'orchard-below', marks: 31,
      flags: { vaultAccepted: true, vaultCleared: true, vaultResolved: true, vaultNursery: true,
        kilnAccepted: true, kilnCleared: true, kilnResolved: true, kilnMarket: true } }));
  }, characterKey);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const orchard = page.getByRole('region', { name: 'The Orchard Below world' });
  await ready(spring);
  await expect(page.getByText(/Follow the teal flag to Sana/)).toHaveCount(0);
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await landAtNahla(page, spring);
  await expect(page.getByRole('button', { name: /Talk to Nahla/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Take the orchard salvage order' }).click();
  await move(page, spring, 'z', 26.35);
  await move(page, spring, 'x', 48.05);
  await expect(page.getByRole('button', { name: /Enter The Orchard Below/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await ready(orchard);
  await expect(orchard).toHaveAttribute('data-room', 'span');
  await move(page, orchard, 'z', 10.8);
  await page.keyboard.press('KeyE');
  await expect(orchard.getByText('Cross by the winched center deck or the solid east bank.')).toBeVisible();
  await move(page, orchard, 'x', 10.54);
  await move(page, orchard, 'z', -6.1);
  await move(page, orchard, 'x', 0);
  await move(page, orchard, 'z', -10.44);
  await expect(orchard.getByRole('button', { name: /Set the basket in the north cradle/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(orchard).toHaveAttribute('data-room', 'graft');
  await ready(orchard);
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').orchardCheckpoint, characterKey))
    .toMatchObject({ room: 'graft', route: 'bank' });
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(orchard);
  await expect(orchard).toHaveAttribute('data-room', 'graft');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(orchard.getByRole('group', { name: 'Movement controls' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Leave orchard' }).click();
  await ready(spring);
  await page.keyboard.press('KeyE');
  await ready(orchard);
  await expect(orchard).toHaveAttribute('data-room', 'graft');
  expect(errors).toEqual([]);
});
