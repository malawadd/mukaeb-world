import { expect, test } from '@playwright/test';
import { button, ready } from './helpers/guild';
import { actor, walk } from './helpers/market';

test('edits world lighting from the title and discards unapplied changes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Graphics quality' }).selectOption('low');
  await button(page, 'Graphics settings').click();
  const panel = page.getByRole('dialog', { name: 'Graphics settings' });
  const sun = panel.getByRole('combobox', { name: 'Sun shadows' });
  const edges = panel.getByRole('combobox', { name: 'Shadow edges' });
  await expect(edges).toBeDisabled();
  await sun.selectOption('medium');
  await edges.selectOption('pcf-high');
  await button(page, 'Apply changes').click();
  await expect(panel).toHaveCount(0);
  await page.reload();
  await button(page, 'Graphics settings').click();
  await expect(sun).toHaveValue('medium');
  await expect(edges).toHaveValue('pcf-high');
  await button(page, 'Reset to preset').click();
  await expect(sun).toHaveValue('off');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await button(page, 'Graphics settings').click();
  await expect(sun).toHaveValue('medium');
});

test('applies graphics once across both market cameras and preserves the walking position', async ({ page }) => {
  test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Uses a local Practice exchange.');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => {
    if (/shader error|failed to compile|WebGL: INVALID|Could not initialize shader/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('/#/market');
  await ready(page);
  await walk(page, 'z', 5);
  const canvas = actor(page).locator('canvas');
  const old = await canvas.elementHandle();
  const options = async () => {
    await button(page, 'Market settings').click();
    await button(page, 'Graphics').click();
  };
  await options();
  const position = await actor(page).getAttribute('data-market-z');
  await button(page, 'Low').click();
  await page.getByLabel('Sun shadows').selectOption('medium');
  await page.getByLabel('Shadow edges').selectOption('pcf');
  await page.getByLabel('Render scale').selectOption('75');
  await page.getByRole('switch', { name: 'FPS counter' }).click();
  await page.getByRole('switch', { name: '2.5D scenery shadows' }).click();
  expect(await canvas.evaluate((now, before) => now === before, old)).toBe(true);
  await button(page, 'Apply changes').click();
  await ready(page);
  await expect(canvas).toHaveAttribute('data-shadows', 'projected');
  await expect(actor(page)).toContainText(/\d+ FPS/);
  await expect(button(page, 'Apply changes')).toBeDisabled();
  await button(page, 'Close settings').click();
  for (const view of ['3D', '2.5D']) {
    await button(page, view).click();
    await ready(page);
    await expect(canvas).toHaveAttribute('data-shadows', view === '3D' ? 'medium' : 'projected');
    await expect(canvas).toHaveAttribute('data-graphics-quality', 'low');
    await expect(actor(page)).toHaveAttribute('data-market-z', position!);
    expect(await canvas.evaluate(el => (el as HTMLCanvasElement).width / el.clientWidth)).toBeCloseTo(.75, 2);
  }
  await page.setViewportSize({ width: 390, height: 750 });
  await page.reload();
  await ready(page);
  await options();
  await expect(page.getByLabel('Sun shadows')).toHaveValue('medium');
  await button(page, 'Reset to preset').click();
  await button(page, 'Apply changes').click();
  await ready(page);
  await expect(canvas).toHaveAttribute('data-shadows', 'off');
  await expect(actor(page)).not.toContainText('FPS');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
