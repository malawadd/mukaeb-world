import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

const world = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });
const options = (page: Page) => page.getByText('View & sound', { exact: true });
const control = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const preset = (page: Page) => control(page, 'Preset');
const time = (page: Page) => control(page, 'Time of day');
const styles = ['sunlit', 'saltglass', 'honey', 'classic'] as const;
type Look = (typeof styles)[number];
type View = '3D Beta' | '2.5D';
const customAppearance = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender' };

async function open(page: Page) {
  await page.addInitScript((appearance) => {
    const key = 'mukaeb-world:windscar-preferences:v1';
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ muted: true }));
  }, customAppearance);
  await page.goto('/#/free-roam');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
}

async function showEnvironment(page: Page, touch = false) {
  const summary = page.getByText('Environment', { exact: true });
  const press = async (element: ReturnType<Page['getByText']>) => touch ? element.tap() : element.click();
  if (!await summary.isVisible()) await press(options(page));
  if (!await preset(page).isVisible()) await press(summary);
}

async function presented(page: Page, appearance: string) {
  await expect(world(page)).toHaveAttribute('data-environment', appearance, { timeout: 10_000 });
}

async function view(page: Page, label: View) {
  const button = page.getByRole('button', { name: label, exact: true });
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await expect(world(page).locator('canvas')).toHaveCount(1);
}

async function move(page: Page, axis: 'x' | 'y' | 'z', key: string, target: number, sign: number) {
  const attribute = 'data-player-' + axis;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ attribute, target, sign }) => {
      const raw = document.querySelector(`[${attribute}]`)?.getAttribute(attribute);
      return raw != null && (Number(raw) - target) * sign >= 0;
    }, { attribute, target, sign }, { timeout: 20_000 });
  } finally { await page.keyboard.up(key); }
}

test('mixes looks while mounted, compares with Classic, and persists only appearance styles', async ({ page }) => {
  await open(page);
  await presented(page, 'classic:classic:classic:live');
  await move(page, 'x', 'KeyD', 2.2, 1);
  await page.getByRole('button', { name: 'Mount horse', exact: true }).click();
  await expect(world(page)).toHaveAttribute('data-ride', 'horse');
  const initialPhase = await world(page).getAttribute('data-day-phase');
  const initialPosition = await world(page).getAttribute('data-player-z');
  await showEnvironment(page);
  await preset(page).selectOption('sunlit');
  await presented(page, 'sunlit:sunlit:sunlit:live');
  await control(page, 'Lighting').selectOption('honey');
  await control(page, 'Textures').selectOption('saltglass');
  await time(page).selectOption('night');
  await presented(page, 'honey:saltglass:sunlit:night');
  await expect(preset(page)).toHaveValue('custom');
  expect(await world(page).getAttribute('data-player-z')).toBe(initialPosition);
  expect(await world(page).getAttribute('data-day-phase')).toBe(initialPhase);

  const compare = page.getByRole('button', { name: 'Compare with Classic', exact: true });
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await presented(page, 'classic:classic:classic:night');
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'false');
  await presented(page, 'honey:saltglass:sunlit:night');

  await options(page).click();
  await view(page, '2.5D');
  await presented(page, 'honey:saltglass:sunlit:night');
  await expect(world(page)).toHaveAttribute('data-ride', 'horse');
  await page.reload();
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await presented(page, 'honey:saltglass:sunlit:live');
  await showEnvironment(page);
  await expect(preset(page)).toHaveValue('custom');
  await page.getByRole('button', { name: 'Reset appearance', exact: true }).click();
  await presented(page, 'classic:classic:classic:live');
  await expect(preset(page)).toHaveValue('classic');
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('mukaeb-world:appearance:v1') ?? '{}'))).toEqual(customAppearance);
});

test('keeps canvas identity and resident textures stable through twenty look changes in each view', async ({ page }, testInfo) => {
  // Hold the idle avatar at one frame so its sprite cache cannot skew material residency.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const summary = [];
  for (const label of ['3D Beta', '2.5D'] as const) {
    await view(page, label);
    await showEnvironment(page);
    const canvas = world(page).locator('canvas');
    const original = await canvas.elementHandle();
    const first = {} as Record<Look, number>;
    const resident = {} as Record<Look, number>;
    const repeated: number[] = [];

    async function switchLook(look: Look) {
      await preset(page).selectOption(look);
      await presented(page, `${look}:${look}:${look}:live`);
      const stamp = await world(page).getAttribute('data-environment-switch-ms');
      expect(stamp).toMatch(/^\d+(\.\d+)?$/);
      expect(await canvas.evaluate((current, initial) => current === initial, original)).toBe(true);
      return Number(stamp);
    }

    async function residentCount() {
      // Resident counters are published with the 400 ms performance sample.
      await page.waitForTimeout(440);
      const count = await world(page).getAttribute('data-resident-textures');
      expect(count).toMatch(/^\d+$/);
      return Number(count);
    }

    for (const look of styles) {
      first[look] = await switchLook(look);
      resident[look] = await residentCount();
    }
    for (let index = 0; index < 20; index++) {
      const look = styles[index % styles.length];
      repeated.push(await switchLook(look));
      if (index >= 16) expect(await residentCount()).toBe(resident[look]);
    }
    summary.push({ view: label, first, repeated, resident });
    await options(page).click();
  }
  await testInfo.attach('appearance-switch-timings.json', { body: JSON.stringify(summary, null, 2), contentType: 'application/json' });
});

test('keeps an airborne position, collected find and current look after a WebGL retry', async ({ page }) => {
  await open(page);
  await move(page, 'x', 'KeyA', -31, -1);
  await move(page, 'z', 'KeyS', 19.2, 1);
  await page.getByRole('button', { name: /Collect Scored Practice Tile/ }).click();
  await expect(world(page)).toHaveAttribute('data-field-finds', '1');
  await page.keyboard.press('KeyF');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  await move(page, 'y', 'Space', 7, 1);
  await page.keyboard.press('KeyR');
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '0.110');
  const elevation = await world(page).getAttribute('data-player-y');
  await showEnvironment(page);
  await preset(page).selectOption('saltglass');
  await time(page).selectOption('sunset');
  await presented(page, 'saltglass:saltglass:saltglass:sunset');
  await options(page).click();

  expect(await world(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const loss = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!loss) return false;
    loss.loseContext();
    return true;
  })).toBe(true);
  await expect(world(page)).toHaveAttribute('data-graphics', 'unavailable');
  await page.getByRole('button', { name: 'Retry view' }).click();
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await presented(page, 'saltglass:saltglass:saltglass:sunset');
  await expect(world(page)).toHaveAttribute('data-field-finds', '1');
  await expect(world(page)).toHaveAttribute('data-ride', 'flight');
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '0.110');
  expect(await world(page).getAttribute('data-player-y')).toBe(elevation);

  for (const label of ['2.5D', '3D Beta'] as const) {
    await view(page, label);
    await presented(page, 'saltglass:saltglass:saltglass:sunset');
    await expect(world(page)).toHaveAttribute('data-field-finds', '1');
    await expect(world(page)).toHaveAttribute('data-ride', 'flight');
    expect(await world(page).getAttribute('data-player-y')).toBe(elevation);
  }
  await expect(world(page)).toHaveAttribute('data-camera-yaw', '0.110');
});

test('freezes the active look in a comparison and keeps the player appearance settings afterward', async ({ page }) => {
  await open(page);
  await showEnvironment(page);
  await preset(page).selectOption('honey');
  await time(page).selectOption('dawn');
  await presented(page, 'honey:honey:honey:dawn');
  await options(page).click();
  const performance = page.locator('summary[aria-label="Performance"]');
  await performance.click();
  await page.getByRole('button', { name: 'Run Comparison' }).click();
  await expect(world(page)).toHaveAttribute('data-ride', 'driver');
  await performance.click();
  await showEnvironment(page);
  await expect(preset(page)).toBeDisabled();
  await expect(time(page)).toBeDisabled();
  await options(page).click();
  await performance.click();
  await page.getByRole('button', { name: 'Stop Comparison' }).click();
  const output = page.locator('[data-benchmark-report]');
  await expect(output).toHaveAttribute('data-benchmark-report', /"status":"stopped"/);
  expect(JSON.parse(await output.getAttribute('data-benchmark-report') ?? '{}').environment)
    .toMatchObject({ lighting: 'honey', textures: 'honey', sky: 'honey', time: 'dawn' });
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await expect(world(page)).toHaveAttribute('data-ride', 'foot');
  await presented(page, 'honey:honey:honey:dawn');
});

test.describe('environment controls on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('shows appearance options and camera controls at 390 px', async ({ page }) => {
    await open(page);
    await showEnvironment(page, true);
    await expect(preset(page)).toBeInViewport();
    await preset(page).selectOption('sunlit');
    await time(page).selectOption('night');
    await presented(page, 'sunlit:sunlit:sunlit:night');
    await expect(page.getByRole('checkbox', { name: 'Reduce scene motion' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await options(page).tap();
    await expect(page.getByRole('button', { name: 'Move up' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Fly', exact: true })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: '2.5D', exact: true }).tap();
    await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
    await presented(page, 'sunlit:sunlit:sunlit:night');
  });
});
