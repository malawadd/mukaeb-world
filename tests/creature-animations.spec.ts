import { expect, test, type Page } from '@playwright/test';
import { finishFirstVisit } from './helpers/origin-flow';

function preview(page: Page) {
  return page.getByRole('region', { name: 'Creature animation stage' });
}

async function selectView(page: Page, name: '2.5D' | '3D') {
  const button = page.getByRole('button', { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(preview(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(preview(page).locator('canvas')).toHaveCount(1);
}

test('plays a solo flight and a two-creature encounter at a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/animations');
  await page.getByRole('link', { name: 'Creatures' }).click();
  await expect(page.getByRole('heading', { name: 'Creature Animation Preview' })).toBeFocused();
  await expect(preview(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  const creatures = page.getByRole('combobox', { name: 'Creature', exact: true });
  const facing = page.getByRole('combobox', { name: 'Facing', exact: true });
  const clips = page.getByRole('combobox', { name: 'Animation clip' });
  const slider = page.getByRole('slider', { name: 'Playhead' });
  await expect(creatures.locator('option')).toHaveCount(7);
  await creatures.selectOption('ridge-kite');
  await expect(clips.locator('option')).toHaveCount(23);
  await clips.selectOption('thermal-bank-left');
  await facing.selectOption('6');
  await expect(slider).toHaveValue('0');
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('1');
  await selectView(page, '3D');
  await expect(slider).toHaveValue('1');
  await expect(facing).toHaveValue('6');
  await expect(clips).toHaveValue('thermal-bank-left');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(1);

  await page.getByRole('button', { name: 'Encounters', exact: true }).click();
  const scenes = page.getByRole('combobox', { name: 'Encounter', exact: true });
  await expect(scenes.locator('option')).toHaveCount(10);
  await scenes.selectOption('lantern-circuit');
  await page.getByRole('button', { name: /First perch.*104/ }).click();
  await expect(slider).toHaveValue('104');
  await selectView(page, '2.5D');
  await expect(scenes).toHaveValue('lantern-circuit');
  await expect(slider).toHaveValue('104');
  await expect(preview(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('uses the saved Mukaeb in a scrubbed Shardback encounter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/create');
  await page.getByRole('button', { name: 'Lavender', exact: true }).click();
  await page.getByRole('tab', { name: 'Clothes' }).click();
  await page.getByRole('button', { name: 'Traveler', exact: true }).click();
  await page.getByRole('button', { name: 'Indigo', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await finishFirstVisit(page);
  await page.getByRole('link', { name: 'Animation Preview' }).click();
  await page.getByRole('link', { name: 'Creatures' }).click();
  await page.getByRole('button', { name: 'Encounters', exact: true }).click();
  await page.getByRole('combobox', { name: 'Encounter', exact: true }).selectOption('den-warning');
  await page.getByRole('button', { name: /Ground impact.*100/ }).click();
  await expect(preview(page)).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);
  await selectView(page, '3D');
  await expect(page.getByRole('slider', { name: 'Playhead' })).toHaveValue('100');
  await expect(preview(page)).toHaveAttribute('data-selection', 'den-warning');
  await expect(preview(page)).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);
  await expect(page.getByText('Saved Mukaeb', { exact: true })).toBeVisible();
});
