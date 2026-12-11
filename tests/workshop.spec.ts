import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { hands, textures } from '../src/workshop/catalog';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const playhead = (page: Page) => page.getByRole('slider', { name: 'Playhead' });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/shader error|failed to compile|WebGL: INVALID|too many active WebGL/i.test(message.text())) errors.push(message.text());
  });
  return errors;
}

test.use({ reducedMotion: 'reduce' });

test('previews the full element library, animated tiles and both camera angles', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/#/animations');
  await page.getByRole('link', { name: 'Textures' }).click();
  const stage = page.getByRole('region', { name: 'Texture stage' });
  await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 20000 });
  await expect(playhead(page)).toHaveValue('0');
  const canvas = stage.locator('canvas');
  const fire = await canvas.screenshot();
  await playhead(page).fill('37');
  expect((await canvas.screenshot()).equals(fire)).toBe(false);
  await playhead(page).fill('0');
  expect((await canvas.screenshot()).equals(fire)).toBe(true);
  for (const item of textures) {
    await button(page, item.label).click();
    await expect(stage).toHaveAttribute('data-item', item.id);
    await expect(stage).toHaveAttribute('data-graphics', 'ready');
    await playhead(page).fill('52');
  }
  await page.getByRole('combobox', { name: 'Filter elements' }).selectOption('Water');
  await expect(button(page, 'Campfire')).toHaveCount(0);
  await button(page, 'Waterfall').click();
  await playhead(page).fill('21');
  await button(page, '2.5D').click();
  await expect(playhead(page)).toHaveValue('21');
  await button(page, 'Texture tile').click();
  await button(page, '4×').click();
  await expect(button(page, '4×')).toHaveAttribute('aria-pressed', 'true');
  const water = await canvas.screenshot();
  await playhead(page).fill('42');
  expect((await canvas.screenshot()).equals(water)).toBe(false);
  await button(page, '3D').click();
  await button(page, 'Rotate left').click();
  await button(page, 'Zoom in').click();
  await button(page, 'Reset view').click();
  await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('0.5');
  await button(page, 'Play').click();
  await expect.poll(() => playhead(page).inputValue()).not.toBe('42');
  await button(page, 'Pause').click();
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('fits a saved character on a narrow low-quality display and swaps hand gear without editing the save', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const appearance = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender' };
  await page.addInitScript(look => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(look));
    localStorage.setItem('mukaeb-world:graphics-quality:v1', 'low');
  }, appearance);
  await page.goto('/#/animations/textures');
  await page.getByRole('link', { name: 'Hand Gear' }).click();
  const stage = page.getByRole('region', { name: 'Hand gear stage' });
  await expect(stage).toHaveAttribute('data-appearance-key', /^traveler:indigo:lavender:/);
  const canvas = stage.locator('canvas');
  for (const item of hands) {
    await button(page, item.label).click();
    await expect(stage).toHaveAttribute('data-item', item.id);
    await button(page, item.action!).click();
    await playhead(page).fill('22');
    await expect(stage).toHaveAttribute('data-graphics', 'ready');
    await button(page, 'Attack ' + item.attack).click();
    await expect(playhead(page)).toHaveAttribute('max', '47');
    await playhead(page).fill('20');
    await expect(stage).toHaveAttribute('data-motion', 'attack');
    await button(page, 'Special ' + item.special).click();
    await expect(playhead(page)).toHaveAttribute('max', '71');
    await playhead(page).fill('46');
    await expect(stage).toHaveAttribute('data-motion', 'special');
    await expect(stage).toHaveAttribute('data-graphics', 'ready');
  }
  await button(page, 'Star cannon').click();
  await playhead(page).fill('37');
  const charge = await canvas.screenshot();
  await playhead(page).fill('46');
  expect((await canvas.screenshot()).equals(charge)).toBe(false);
  await playhead(page).fill('37');
  expect((await canvas.screenshot()).equals(charge)).toBe(true);
  await button(page, 'Brass gauntlets').click();
  await button(page, 'Equip').click();
  const original = await canvas.screenshot();
  await playhead(page).fill('32');
  expect((await canvas.screenshot()).equals(original)).toBe(false);
  await button(page, 'Celebrate').click();
  await button(page, 'Idle').click();
  await button(page, '2.5D').click();
  await expect(stage).toHaveAttribute('data-motion', 'idle');
  await expect(canvas).toHaveCount(1);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mukaeb-world:appearance:v1')!))).toEqual(appearance);
  expect(errors).toEqual([]);
});
