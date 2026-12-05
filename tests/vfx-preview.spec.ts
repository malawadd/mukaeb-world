import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

test('scrubs spell outcomes at phone width and preserves the selected frame between views', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/animations');
  await page.getByRole('link', { name: 'VFX', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'VFX Preview' })).toBeFocused();
  const stage = page.getByRole('region', { name: 'VFX animation stage' });
  const study = page.getByRole('combobox', { name: 'Effect study' });
  const outcome = page.getByRole('combobox', { name: 'Outcome' });
  const phase = page.getByRole('combobox', { name: 'Phase', exact: true });
  const facing = page.getByRole('combobox', { name: 'Facing' });
  const head = page.getByRole('slider', { name: 'Playhead' });
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(stage).toHaveAttribute('data-appearance-key', /^original:original:/);
  await expect(study.locator('option')).toHaveCount(54);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: 'Reduced effects' })).toBeChecked();
  await study.selectOption('frost-shard');
  await outcome.selectOption('receiver');
  await phase.selectOption('travel');
  await facing.selectOption('5');
  await head.press('ArrowRight');
  await expect(head).toHaveValue('1');
  await page.getByRole('checkbox', { name: 'Effects only' }).check();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(stage.locator('canvas')).toHaveCount(1);
  await expect(study).toHaveValue('frost-shard');
  await expect(outcome).toHaveValue('receiver');
  await expect(phase).toHaveValue('travel');
  await expect(facing).toHaveValue('5');
  await expect(head).toHaveValue('1');
  await expect(page.getByRole('checkbox', { name: 'Effects only' })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('shows the saved Mukaeb and an overlapping warning in the interrupted beam study', async ({ page }) => {
  await page.addInitScript((appearance) => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance)),
    { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/animations/vfx');
  const stage = page.getByRole('region', { name: 'VFX animation stage' });
  const slider = page.getByRole('slider', { name: 'Playhead' });
  await page.getByRole('combobox', { name: 'Effect study' }).selectOption('sunthread-beam');
  await page.getByRole('combobox', { name: 'Outcome' }).selectOption('interrupted');
  await page.getByRole('combobox', { name: 'Backdrop' }).selectOption('cistern');
  await page.getByRole('checkbox', { name: 'Enemy warning overlay' }).check();
  await page.getByRole('button', { name: /interrupt.*frame/i }).click();
  const cueFrame = await slider.inputValue();
  expect(Number(cueFrame)).toBeGreaterThan(0);
  await expect(stage).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(stage).toHaveAttribute('data-variant', 'interrupted');
  await expect(slider).toHaveValue(cueFrame);
});
