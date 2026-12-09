import { expect, test, type Locator, type Page } from '@playwright/test';

const styles = ['Current', 'Subtle', 'Elastic', 'Exaggerated'];

async function openComparison(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/animations/combat');
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  const comparison = page.getByRole('region', { name: 'Dad fight comparison' });
  const panels = styles.map((name) => comparison.getByRole('region', { name, exact: true }));
  await readyPanels(panels);
  return { panels, playhead: page.getByRole('slider', { name: 'Playhead' }), gap: page.getByRole('slider', { name: /Starting gap/ }) };
}

async function readyPanels(panels: Locator[]) {
  for (const panel of panels) {
    await expect(panel).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });
    await expect(panel.locator('canvas')).toHaveCount(1);
  }
}

async function expectSameFrame(panels: Locator[], frame: string) {
  for (const panel of panels) await expect(panel).toHaveAttribute('data-frame', frame);
}

test('compares all four reaches at one gap and keeps the shared frame in both renderers', async ({ page }) => {
  const { panels, playhead, gap } = await openComparison(page);
  for (const [index, panel] of panels.entries()) {
    await expect(panel).toHaveAttribute('data-style', styles[index].toLowerCase());
  }
  await expect(gap).toHaveValue('2.55');
  await expectSameFrame(panels, '0');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  await gap.fill('3.5');
  await page.getByRole('button', { name: /First reach test/ }).click();
  await expect(playhead).toHaveValue('24');
  await expectSameFrame(panels, '24');
  for (const [index, panel] of panels.entries()) {
    await expect(panel).toHaveAttribute('data-gap', /^3\.50?$/);
    await expect(panel).toHaveAttribute('data-outcome', index < 2 ? 'whiff' : 'hit');
  }
  const facing = page.getByRole('combobox', { name: 'Facing', exact: true });
  await facing.selectOption('1');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await readyPanels(panels);
  await expect(playhead).toHaveValue('24');
  await expectSameFrame(panels, '24');
  await expect(gap).toHaveValue('3.5');
  await expect(facing).toHaveValue('1');

  await playhead.press('ArrowRight');
  await expectSameFrame(panels, '25');
  await page.getByRole('button', { name: 'Previous frame' }).click();
  await expectSameFrame(panels, '24');
});

test('plays the chosen Dad fight together and keeps the panels usable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { panels, playhead } = await openComparison(page);
  const fight = page.getByRole('combobox', { name: 'Dad fight', exact: true });
  await fight.selectOption('dad-guard');
  await page.getByRole('button', { name: /Raise shield/ }).click();
  await expect(playhead).toHaveValue('8');
  await expectSameFrame(panels, '8');
  await page.getByRole('combobox', { name: 'Speed', exact: true }).selectOption('0.25');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const comparison = page.getByRole('region', { name: 'Dad fight comparison' });
  await expect.poll(() => comparison.evaluate((region) => {
    const frames = [...region.querySelectorAll('[data-style][data-frame]')].map((panel) => Number(panel.getAttribute('data-frame')));
    return frames.length === 4 && frames.every((frame) => frame === frames[0]) ? frames[0] : -1;
  })).toBeGreaterThan(8);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const pausedFrame = await playhead.inputValue();
  await expectSameFrame(panels, pausedFrame);
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await expectSameFrame(panels, '0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (const panel of panels) {
    const bounds = await panel.boundingBox();
    expect(bounds?.width ?? 0).toBeGreaterThan(120);
  }
});
