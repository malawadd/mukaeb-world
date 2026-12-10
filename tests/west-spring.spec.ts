import { expect, test, type Page } from '@playwright/test';

const scene = (page: Page) => page.getByRole('region', { name: 'West Spring world' });
const keys = { x: ['KeyA', 'KeyD'], y: ['KeyC', 'Space'], z: ['KeyW', 'KeyS'] } as const;
type Axis = keyof typeof keys;

async function ready(page: Page) {
  await expect(scene(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 26_000 });
}

async function view(page: Page, label: '2.5D' | '3D') {
  const button = page.getByRole('button', { name: label, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await ready(page);
}

async function move(page: Page, axis: Axis, target: number, margin = .35) {
  const attribute = `data-player-${axis}`;
  const current = Number(await scene(page).getAttribute(attribute));
  if (Math.abs(target - current) <= margin) return;
  const direction = target > current ? 1 : -1;
  const key = keys[axis][Number(direction === 1)];
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ attribute, target, margin, direction }) => {
      const value = document.querySelector('[aria-label="West Spring world"]')?.getAttribute(attribute);
      return value != null && direction * (target - Number(value)) <= margin;
    }, { attribute, target, margin, direction }, { timeout: 16_000 });
  } finally {
    await page.keyboard.up(key);
  }
}

test('ascending from a focused settings disclosure keeps flight controls', async ({ page }) => {
  await page.goto('/#/west-spring');
  await ready(page);
  const settings = scene(page).getByText('Controls & settings', { exact: true });
  await settings.click();
  await expect(settings).toBeFocused();
  await page.keyboard.press('KeyF');
  await expect(scene(page)).toHaveAttribute('data-ride', 'flight');
  await expect(scene(page)).toBeFocused();
  const altitude = Number(await scene(page).getAttribute('data-player-y'));
  await move(page, 'y', altitude + 2.5);
  await expect(settings.locator('..')).toHaveAttribute('open', '');
});

test('visits West Spring from the title and carries water progress through 2.5D and flight', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // A failed WebGL link can leave the simulation running and graphics marked ready.
  page.on('console', message => {
    if (/Could not initialize shader|gl\.getProgramInfoLog|ERROR: \d+:\d+:/.test(message.text())) errors.push(message.text());
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'West Spring', exact: true }).click();
  await ready(page);
  await expect(scene(page)).toHaveAttribute('data-mukaeb-count', '12');
  await move(page, 'z', 21.6);
  await move(page, 'x', 3.20);
  await expect(page.getByRole('button', { name: /Talk to Amira/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Supply the high orchard' }).click();
  await expect(scene(page)).toHaveAttribute('data-stage', 'gate');
  await view(page, '2.5D');
  await expect(scene(page)).toHaveAttribute('data-stage', 'gate');
  await move(page, 'z', 21.14, .12);
  await page.getByRole('button', { name: /^Fly/ }).click();
  await expect(scene(page)).toHaveAttribute('data-ride', 'flight');
  await move(page, 'y', 6.4);
  const released = Number(await scene(page).getAttribute('data-tick'));
  await expect.poll(async () => Number(await scene(page).getAttribute('data-tick'))).toBeGreaterThan(released + 8);
  const height = await scene(page).getAttribute('data-player-y');
  await view(page, '3D');
  await expect(scene(page)).toHaveAttribute('data-player-y', height!);
  await expect(scene(page)).toHaveAttribute('data-stage', 'gate');
  await page.keyboard.down('KeyC');
  try { await expect(scene(page)).toHaveAttribute('data-ride', 'foot'); }
  finally { await page.keyboard.up('KeyC'); }
  await move(page, 'z', 17.35);
  await move(page, 'x', 12.1);
  await move(page, 'z', 14.1);
  await move(page, 'x', 16.5);
  await move(page, 'z', 8.8);
  await move(page, 'x', 23.65);
  await move(page, 'z', 7.1);
  await move(page, 'x', 26.5);
  await move(page, 'z', -14.85);
  await expect(page.getByRole('button', { name: /Orchard headgate/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Open for a full draw' }).click();
  await expect(scene(page)).toHaveAttribute('data-water', 'orchard');
  await view(page, '2.5D');
  await move(page, 'z', -21.9);
  await expect(page.getByRole('button', { name: /Pick ripe fruit/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Pick the orchard fruit' }).click();
  await move(page, 'z', 7.1);
  await move(page, 'x', 23.55);
  await move(page, 'z', 8.8);
  await move(page, 'x', 16.5);
  await move(page, 'z', 14.4);
  await expect(page.getByRole('button', { name: /Pack the harvest/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Weigh and pack the harvest' }).click();
  await expect(scene(page)).toHaveAttribute('data-stage', 'done');
  await move(page, 'z', 39.6);
  await move(page, 'x', 18.5);
  await expect(page.getByRole('button', { name: /Talk to Nadir/ })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Sell packed harvest · 9 marks' }).click();
  await expect(scene(page)).toHaveAttribute('data-marks', '9');
  await view(page, '3D');
  await expect(scene(page)).toHaveAttribute('data-produce-sold', 'true');
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('region', { name: /Nadir/ })).toContainText('shipping rack');
  await expect(page.getByRole('button', { name: /Sell packed harvest/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('passes through the guest door and hangs the woven screen after a view switch', async ({ page }) => {
  await page.goto('/#/west-spring');
  await ready(page);
  await move(page, 'z', 42.8);
  await move(page, 'x', -22.9);
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Take the reed screen' }).click();
  await expect(scene(page)).toHaveAttribute('data-mat', 'carried');
  await view(page, '2.5D');
  await move(page, 'x', -21.5);
  await move(page, 'z', 37.9);
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Hang the screen for Tariq' }).click();
  await view(page, '3D');
  await expect(scene(page)).toHaveAttribute('data-mat', 'hung');
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('region', { name: /Tariq/ })).toContainText('one-mark bonus');
});

test('starts the twelve-Mukaeb rehearsal and reaches the lower orchard via public lanes', async ({ page }) => {
  await page.goto('/#/west-spring');
  await ready(page);
  await page.getByText('Work crews · 12 in rehearsal', { exact: true }).click();
  await expect(page.getByText('You and 11 simulated Mukaebs working across the spring.')).toBeVisible();
  for (const text of ['Zahra · Caravan Terrace', 'Wafa · Waterworks', 'Nahla · Orchards']) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await page.getByText('Work crews · 12 in rehearsal', { exact: true }).click();
  await move(page, 'z', 55.8);
  await move(page, 'x', 13.8);
  await move(page, 'z', 26.5);
  await view(page, '2.5D');
  await move(page, 'x', 44.3);
  await expect(scene(page)).toHaveAttribute('data-mukaeb-count', '12');
  await page.getByText('Work crews · 12 in rehearsal', { exact: true }).click();
  await expect(page.getByText(/^[1-9][0-9]* provision bundles completed$/)).toBeVisible();
});

test.describe('West Spring touch controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('opens both views and holds a touch direction at 390 px', async ({ page }) => {
    await page.goto('/#/west-spring');
    await ready(page);
    await view(page, '2.5D');
    const controls = page.getByRole('group', { name: 'Movement controls' });
    const up = controls.getByRole('button', { name: 'Move up' });
    await expect(up).toBeVisible();
    const rect = (await up.boundingBox())!;
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
      { x: rect.x + rect.width * .5, y: rect.y + rect.height * .5 },
    ] });
    try {
      await expect.poll(async () => Number(await scene(page).getAttribute('data-player-z'))).toBeLessThan(72.8);
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
