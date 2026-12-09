import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });

async function move(page: Page, world: Locator, axis: keyof typeof axes, target: number) {
  const attribute = `data-player-${axis}`, label = await world.getAttribute('aria-label');
  const current = Number(await world.getAttribute(attribute)), margin = .17;
  const direction = Math.sign(target - current), key = axes[axis][Number(direction > 0)];
  if (Math.abs(target - current) <= margin) return;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, direction, target, margin, key }) => {
      const value = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      if (value == null || direction * (target - Number(value)) >= margin) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      return true;
    }, { label, attribute, direction, target, margin, key }, { timeout: 8_000 });
  } finally { await page.keyboard.up(key); }
}

test('resumes at the remaining copper coil and finishes from the marked east pad in 2.5D', async ({ page }) => {
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ tracked: 'undertow', marks: 8,
      progress: { undertow: 'vault' }, flags: { vaultAccepted: true },
      undertowCheckpoint: { room: 'boss', latch: true, cuts: 2, bank: null, coils: 2, conductor: 3, dry: false } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const vault = page.getByRole('region', { name: 'Undertow Vault world' });
  await ready(spring);
  await expect(spring.getByText(/The crew kept your completed work/)).toBeVisible();
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(spring);
  await expect(spring.getByRole('button', { name: /Enter Undertow Vault/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await ready(vault);
  await expect(vault).toHaveAttribute('data-boss-stage', '2');
  const x = (value: number) => move(page, vault, 'x', value);
  const z = (value: number) => move(page, vault, 'z', value);
  await x(9.35);
  await z(.08);
  await expect(vault.getByText(/Charge lined up/)).toBeVisible();
  await expect(vault).toHaveAttribute('data-boss-phase', 'locked');
  await page.keyboard.press('KeyK');
  await z(2.17);
  await expect(vault).toHaveAttribute('data-boss-phase', 'exposed');
  await x(8.05);
  await expect(vault.getByText(/In reach/)).toBeVisible();
  for (let hit = 0; hit < 3; hit++) {
    if (await vault.getAttribute('data-cleared') === 'true') break;
    const before = Number(await vault.getAttribute('data-tick'));
    await page.keyboard.press('KeyJ');
    await expect.poll(async () => await vault.getAttribute('data-cleared') === 'true' ||
      Number(await vault.getAttribute('data-tick')) > before + 36).toBe(true);
  }
  await expect(vault).toHaveAttribute('data-cleared', 'true');
  await page.keyboard.press('KeyE');
  await ready(spring);
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).undertowCheckpoint?.coils, profile)).toBe(3);
});
