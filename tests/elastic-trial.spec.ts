import { expect, test } from '@playwright/test';

test('plays the Elastic spar in both views and keeps the round when the renderer changes', async ({ page }) => {
  await page.goto('/#/animations/combat');
  await page.getByRole('button', { name: 'Elastic Trial', exact: true }).click();
  const arena = page.getByRole('region', { name: 'Elastic sparring arena' });
  const round = page.locator('[data-elastic-trial]');
  const dadHealth = page.getByRole('meter', { name: 'Dad health' });
  await expect(arena).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(round).toHaveAttribute('data-tick', '0');
  await page.getByRole('checkbox', { name: 'Sound', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Start sparring' }).click();
  await page.keyboard.press('KeyJ');
  await expect(round).toHaveAttribute('data-event', 'hit');
  await expect(dadHealth).toHaveAttribute('value', '5');

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const heldTick = await round.getAttribute('data-tick');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(arena).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(round).toHaveAttribute('data-tick', heldTick!);
  await expect(dadHealth).toHaveAttribute('value', '5');
  await expect(arena.locator('canvas')).toHaveCount(1);

  await page.getByRole('button', { name: 'Restart round', exact: true }).click();
  await expect(dadHealth).toHaveAttribute('value', '6');
  await page.keyboard.down('KeyL');
  try {
    await expect(round).toHaveAttribute('data-event', 'block');
    await expect(page.getByRole('meter', { name: 'Mukaeb health' })).toHaveAttribute('value', '5');
  } finally { await page.keyboard.up('KeyL'); }
});

test.describe('touch trial', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('accepts a touch strike and keeps effects and impact pause accessible at phone width', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/animations/combat');
    await page.getByRole('button', { name: 'Elastic Trial', exact: true }).tap();
    const arena = page.getByRole('region', { name: 'Elastic sparring arena' });
    await expect(arena).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
    await expect(page.getByRole('checkbox', { name: 'Impact pause' })).not.toBeChecked();
    await page.getByRole('checkbox', { name: 'Effects', exact: true }).uncheck();
    await page.getByRole('button', { name: 'Start sparring' }).tap();
    await page.getByRole('button', { name: /^Attack/ }).tap();
    await expect(page.getByRole('meter', { name: 'Dad health' })).toHaveAttribute('value', '5');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
