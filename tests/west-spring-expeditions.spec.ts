import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

async function move(page: Page, world: Locator, axis: 'x' | 'y' | 'z', target: number) {
  const attribute = `data-player-${axis}`;
  const current = Number(await world.getAttribute(attribute));
  if (Math.abs(target - current) < .22) return;
  const direction = Math.sign(target - current);
  const controls = { x: ['KeyA', 'KeyD'], y: ['KeyC', 'Space'], z: ['KeyW', 'KeyS'] }[axis];
  const key = controls[Number(direction > 0)];
  const selector = `[aria-label="${await world.getAttribute('aria-label')}"]`;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ selector, attribute, target, direction, key }) => {
      const current = document.querySelector(selector)?.getAttribute(attribute);
      if (current == null || direction * (target - Number(current)) >= .22) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      return true;
    }, { selector, attribute, direction, target, key }, { timeout: 15_000 });
  } finally { await page.keyboard.up(key); }
}

async function enterUndertow(page: Page) {
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const vault = page.getByRole('region', { name: 'Undertow Vault world' });
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  const step = (axis: 'x' | 'z', target: number) => move(page, spring, axis, target);
  await step('x', -3.35);
  await step('z', 70.13);
  await expect(page.getByRole('button', { name: /Talk to Hafsa/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Join the Undertow expedition', exact: true }).click();
  await step('z', 69.15);
  await step('x', 7.55);
  await step('z', 67.0);
  await expect(page.getByRole('button', { name: /Enter Undertow Vault/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(vault).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  return { spring, vault };
}

test('enters an expedition normally, keeps live pump state across views, and returns with the same quest', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const { spring, vault } = await enterUndertow(page);
  await move(page, vault, 'z', 8.3);
  await page.keyboard.press('KeyE');
  await expect(vault.getByText(/Pressure .*Inlet metered/)).toBeVisible();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(vault).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await expect(vault.getByText(/Pressure .*Inlet metered/)).toBeVisible();
  await expect(vault).toHaveAttribute('data-room', 'water');
  await page.getByRole('button', { name: 'Leave vault', exact: true }).click();
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await expect(page.getByRole('button', { name: /Enter Undertow Vault/ })).toBeEnabled();
  expect(errors).toEqual([]);
});

test.describe('390 px expedition controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('shows gauges beside the touch controls and operates a pump by touch', async ({ page }) => {
    const { vault } = await enterUndertow(page);
    await expect(vault.getByRole('group', { name: 'Movement controls' })).toBeVisible();
    await move(page, vault, 'z', 8.3);
    await vault.getByRole('button', { name: /Set inlet to metered/ }).tap();
    await expect(vault.getByText(/Pressure .*Inlet metered/)).toBeVisible();
    const close = vault.getByRole('button', { name: /Close inlet/ });
    await expect(close).toBeVisible();
    await close.tap();
    await expect(vault.getByText(/Pressure .*Inlet off/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

async function reachKilnCourt(page: Page, x: number, z: number) {
  const spring = page.getByRole('region', { name: 'West Spring world' });
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await page.keyboard.press('KeyF');
  await expect(spring).toHaveAttribute('data-ride', 'flight');
  await move(page, spring, 'y', 56);
  await move(page, spring, 'x', x);
  await move(page, spring, 'z', z);
  await page.keyboard.down('KeyC');
  try { await expect(spring).toHaveAttribute('data-ride', 'foot', { timeout: 15_000 }); }
  finally { await page.keyboard.up('KeyC'); }
  return spring;
}

test('continues Hafsa’s completed order at Kiln Court and keeps the dry recipe on a view switch', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ progress: { undertow: 'done' },
    flags: { vaultAccepted: true, vaultCleared: true, vaultResolved: true, vaultNursery: true }, tracked: 'ashglass', marks: 12 })),
  `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`);
  await page.goto('/#/west-spring');
  const spring = await reachKilnCourt(page, 85.4, 28.6);
  await move(page, spring, 'x', 86.2);
  await move(page, spring, 'z', 28.1);
  await expect(page.getByRole('button', { name: /Talk to Faris/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Join the kiln crew' }).click();
  await move(page, spring, 'x', 89.5);
  await move(page, spring, 'z', 23.2);
  await expect(page.getByRole('button', { name: /Enter Ashglass Kiln/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  const kiln = page.getByRole('region', { name: 'Ashglass Kiln world' });
  await expect(kiln).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await expect(kiln.getByText(/West .*\(52–71°\)/)).toBeVisible();
  await move(page, kiln, 'x', -9.7);
  await move(page, kiln, 'z', 6.45);
  await expect(kiln.getByRole('button', { name: /West bellows.*bank.*stoke/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(kiln.getByRole('button', { name: /Bank heat/ })).toBeEnabled();
  await page.keyboard.press('KeyJ');
  await expect(kiln.getByRole('button', { name: /West bellows.*bank.*stoke/ })).toBeEnabled();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(kiln).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await expect(kiln.getByText(/West .*\(52–71°\)/)).toBeVisible();
});

test('persists a newly reached Cold Flue pocket through a full reload', async ({ page }) => {
  test.setTimeout(145_000);
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ progress: { undertow: 'done', ashglass: 'kiln' },
      flags: { vaultAccepted: true, vaultCleared: true, vaultResolved: true, vaultNursery: true, kilnAccepted: true }, tracked: 'ashglass', marks: 12,
      ashglassCheckpoint: { west: 2, east: 2, north: 2, pockets: 1, dry: true } }));
  }, `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`);
  await page.goto('/#/west-spring');
  const kiln = page.getByRole('region', { name: 'Ashglass Kiln world' });
  async function enter() {
    const spring = await reachKilnCourt(page, 89.5, 23.2);
    await expect(spring.getByRole('button', { name: /Enter Ashglass Kiln/ })).toBeEnabled();
    await page.keyboard.press('KeyE');
    await expect(kiln).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
    await expect(kiln).toHaveAttribute('data-phase', 'release');
  }
  await enter();
  await expect(kiln.getByText(/1\/3 pockets reached/)).toBeVisible();
  await move(page, kiln, 'x', -1.78);
  await move(page, kiln, 'z', 10.12);
  await expect(kiln.getByRole('button', { name: /Ask the kiln keeper to exhaust/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await move(page, kiln, 'x', -9.7);
  await move(page, kiln, 'z', 6.45);
  await expect(kiln.getByRole('button', { name: /West airflow.*bank.*push/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(kiln.getByText(/2\/3 pockets reached/)).toBeVisible();
  await page.reload();
  await enter();
  await expect(kiln.getByText(/2\/3 pockets reached/)).toBeVisible();
  await expect(kiln.getByText(/Guide the Cinderwing through the north pocket/)).toBeVisible();
});
