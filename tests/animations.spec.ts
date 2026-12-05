import { expect, test } from '@playwright/test';
import { finishFirstVisit } from './helpers/origin-flow';

test('previews the original and the saved Mukaeb in both animation views', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Animation Preview' }).click();

  const stage = page.getByRole('region', { name: 'Animation stage' });
  const seek = page.getByRole('slider', { name: 'Playhead' });
  const clip = page.getByRole('combobox', { name: 'Animation clip' });
  const facing = page.getByRole('combobox', { name: 'Facing' });
  const effects = page.getByRole('checkbox', { name: 'Show spell effects' });
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(stage).toHaveAttribute('data-appearance-key', /^original:original:/);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await expect(seek).toHaveValue('0');
  await expect(clip.locator('option')).toHaveCount(81);

  await page.getByRole('link', { name: 'Title menu' }).click();
  await page.getByRole('link', { name: 'Create Mukaeb' }).click();
  await page.getByRole('button', { name: 'Lavender', exact: true }).click();
  await page.getByRole('tab', { name: 'Clothes' }).click();
  await page.getByRole('button', { name: 'Traveler', exact: true }).click();
  await page.getByRole('button', { name: 'Indigo', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await finishFirstVisit(page);
  await page.getByRole('link', { name: 'Animation Preview' }).click();
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(stage).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);

  await clip.selectOption('cast-bolt');
  await facing.selectOption('6');
  await page.getByRole('button', { name: /^release frame/i }).click();
  await expect(seek).toHaveValue('9');
  const spell = page.getByRole('combobox', { name: 'Spell effect' });
  await spell.selectOption({ label: 'Frost shard' });
  await effects.uncheck();

  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(stage).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);
  await expect(stage.locator('canvas')).toHaveCount(1);
  await expect(clip).toHaveValue('cast-bolt');
  await expect(facing).toHaveValue('6');
  await expect(seek).toHaveValue('9');
  await expect(effects).not.toBeChecked();
  await expect(spell.locator('option:checked')).toHaveText('Frost shard');
  await seek.press('ArrowRight');
  await expect(seek).toHaveValue('10');
  const withoutEffect = await stage.locator('canvas').screenshot();
  await effects.check();
  expect((await stage.locator('canvas').screenshot()).equals(withoutEffect)).toBe(false);

  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(stage.locator('canvas')).toHaveCount(1);
  await expect(seek).toHaveValue('10');
  await expect(effects).toBeChecked();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => Number(await seek.inputValue())).toBeGreaterThan(10);
});
