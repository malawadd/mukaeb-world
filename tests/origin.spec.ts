import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { courtyard, lightCourtyardLantern, opening, skipOpening } from './helpers/origin-flow';

function story(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('mukaeb-world:profile:v2') ?? '{}').story);
}

function openingFrame(page: Page) {
  return opening(page).getAttribute('data-origin-frame').then(Number);
}

test('a first save opens the cinematic and preserves the playable childhood checkpoint', async ({ page }) => {
  await page.goto('/#/create');
  await page.getByRole('button', { name: 'Lavender', exact: true }).click();
  await page.getByRole('button', { name: 'Freckles', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await expect(page.getByRole('heading', { name: 'A Light in the Court' })).toBeVisible();
  await expect(opening(page)).toHaveAttribute('data-origin-status', 'ready', { timeout: 18_000 });
  await expect(opening(page).locator('canvas')).toHaveCount(1);
  await expect.poll(() => openingFrame(page)).toBeGreaterThan(8);

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const pausedAt = await openingFrame(page);
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  expect(await openingFrame(page)).toBe(pausedAt);
  expect(await story(page)).toBe('opening');

  await page.reload();
  await expect(opening(page)).toHaveAttribute('data-origin-shot', 'arrival');
  await skipOpening(page);
  await expect(courtyard(page).locator('canvas')).toBeVisible({ timeout: 18_000 });
  expect(await story(page)).toBe('childhood');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A few years later' })).toBeVisible();
  await lightCourtyardLantern(page);
  await page.getByRole('button', { name: 'Continue to menu' }).click();
  await expect(page.getByRole('link', { name: 'Replay Opening' })).toBeVisible();
  expect(await story(page)).toBe('complete');

  await page.getByRole('link', { name: 'Edit Mukaeb' }).click();
  await expect(page.getByRole('region', { name: 'Rotate Mukaeb' })).toHaveAttribute('data-appearance-key', /lavender:.*freckles/);
  await page.getByRole('button', { name: 'Mint', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await page.getByRole('link', { name: 'Replay Opening' }).click();
  await expect(opening(page)).toHaveAttribute('data-origin-status', 'ready', { timeout: 18_000 });
  await page.getByRole('button', { name: 'Skip opening' }).click();
  await expect(page.getByRole('link', { name: 'Replay Opening' })).toBeVisible();
  expect(await story(page)).toBe('complete');
});

test('plays a ten-second embrace slice and scrubs it in reduced motion on a phone', async ({ page }, testInfo) => {
  const dev = await page.request.get('/@vite/client');
  test.skip(!dev.headers()['content-type']?.includes('javascript'), 'The animatic route is available in development builds.');
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
  }, { ...defaultAppearance, skinToneId: 'lavender', markingId: 'freckles', paletteId: 'indigo' });
  await page.goto('/?time=43#/origin-preview');
  const stage = opening(page);
  const canvas = stage.locator('canvas');
  const timeline = page.getByRole('slider', { name: 'Timeline' });
  await expect(stage).toHaveAttribute('data-origin-status', 'ready', { timeout: 18_000 });
  await expect(stage).toHaveAttribute('data-origin-shot', 'embrace');
  await expect.poll(() => openingFrame(page)).toBe(1032);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect.poll(() => openingFrame(page), { timeout: 35_000 }).toBeGreaterThanOrEqual(1272);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await canvas.screenshot({ path: testInfo.outputPath('embrace-desktop.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?time=49#/origin-preview');
  await expect(stage).toHaveAttribute('data-origin-status', 'ready', { timeout: 18_000 });
  await expect(stage).toHaveAttribute('data-origin-shot', 'embrace');
  const caption = page.getByText('[Cloth rustles as the family embraces.]', { exact: true });
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(caption).toBeInViewport();
  const captionBounds = await caption.boundingBox(), resumeBounds = await resume.boundingBox();
  if (!captionBounds || !resumeBounds) throw new Error('The preview caption and playback controls need visible bounds.');
  expect(captionBounds.y + captionBounds.height).toBeLessThanOrEqual(resumeBounds.y);
  await canvas.screenshot({ path: testInfo.outputPath('embrace-phone.png') });

  expect(await canvas.evaluate((element: HTMLCanvasElement) => {
    const loss = element.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!loss) return false;
    loss.loseContext();
    return true;
  })).toBe(true);
  await expect(stage).toHaveAttribute('data-origin-status', 'unavailable');
  await page.getByRole('button', { name: 'Retry graphics' }).click();
  await expect(stage).toHaveAttribute('data-origin-status', 'ready', { timeout: 18_000 });
  await expect(canvas).toHaveCount(1);
  await expect.poll(() => openingFrame(page)).toBe(1176);

  await expect(timeline).toBeVisible();
  await timeline.press('Home');
  await expect(stage).toHaveAttribute('data-origin-shot', 'arrival');
  await expect.poll(() => openingFrame(page)).toBe(0);
  await timeline.press('End');
  await expect(stage).toHaveAttribute('data-origin-shot', 'childhood');
  await expect(timeline).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await canvas.screenshot({ path: testInfo.outputPath('daylight-phone.png') });
});
