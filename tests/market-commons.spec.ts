import { expect, test } from '@playwright/test';
import { actor } from './helpers/market';
import { button, ready } from './helpers/guild';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Uses a local Practice exchange.');

for (const quality of ['high', 'low']) {
  test('keeps the walking route to the commons across warm camera cuts on ' + quality, async ({ page }, evidence) => {
    test.setTimeout(100_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(tier => localStorage.setItem('mukaeb-world:graphics-quality:v1', tier), quality);
    if (quality === 'low') await page.setViewportSize({ width: 412, height: 896 });
    await page.goto('/#/market');
    await ready(page);
    await page.keyboard.press('KeyM');
    const chart = page.getByRole('dialog', { name: 'Market map' });
    await chart.getByText('Meeting places', { exact: true }).click();
    const follow = chart.getByRole('button', { name: 'Follow route', exact: true });
    for (const label of ['Fountain steps', 'Date garden', 'Tea court']) {
      await chart.getByRole('button', { name: label, exact: true }).click();
      await expect(follow).toBeEnabled();
    }
    await page.screenshot({ path: evidence.outputPath('commons-map.png') });
    await follow.click();
    const compass = page.getByRole('img', { name: 'Market compass, waypoint Tea court' });
    await expect(compass).toHaveAttribute('data-route-status', 'active');
    const position = () => actor(page).evaluate(el => [el.getAttribute('data-market-x'), el.getAttribute('data-market-z')]);
    const start = await position();
    const canvas = actor(page).locator('canvas');
    const overhead = await canvas.elementHandle();
    await button(page, '3D').click();
    await ready(page);
    await expect(canvas).toHaveCount(1);
    const perspective = await canvas.elementHandle();
    expect(await canvas.evaluate((current, previous) => current === previous, overhead)).toBe(false);
    await page.screenshot({ path: evidence.outputPath('commons-3d.png') });
    for (const [view, saved] of [['2.5D', overhead], ['3D', perspective], ['2.5D', overhead]] as const) {
      await button(page, view).click();
      await ready(page);
      await expect(compass).toBeVisible();
      await expect(canvas).toHaveCount(1);
      expect(await canvas.evaluate((current, previous) => current === previous, saved)).toBe(true);
      expect(await position()).toEqual(start);
    }
    expect(errors).toEqual([]);
  });
}
