import { expect, test } from '@playwright/test';
import { button, close, desk, enter, guildLaneFromPlaza, panel, ready } from './helpers/guild';
import { interact } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Uses a local Practice exchange.');

test('watches district sales and changing prices before buying anything', async ({ page }) => {
  await enter(page);
  await page.keyboard.press('KeyG');
  const report = page.getByRole('dialog', { name: 'Market movements' });
  const filters = report.getByRole('combobox', { name: 'Trade filters' });
  await expect(filters).toHaveValue('all');
  const recent = report.getByRole('article').filter({ hasText: 'World trade' }).first();
  await expect(recent).toContainText('bought from', { timeout: 45_000 });
  const latest = recent.locator('time');
  const at = await latest.getAttribute('datetime');
  await expect(latest).not.toHaveAttribute('datetime', at!, { timeout: 45_000 });
  await recent.getByRole('button').click();
  await expect(filters).toHaveValue('pair');
  const ticks = report.getByRole('group', { name: 'Inspect settled prices' });
  await ticks.getByRole('button').first().click();
  await expect(report.getByLabel('Price history')).toContainText('each');
  await button(page, '15m').click();
  await expect(report.getByRole('img', { name: /units traded over the last 15m/ })).toBeVisible();
  await button(page, 'Supply routes').click();
  await button(page, 'Copper ore').click();
  await expect(report).toContainText('Northwatch mines');
  await expect(report.getByRole('link', { name: 'Visit source' })).toHaveAttribute('href', /northwatch\?freight=1&item=copper-ore/);
  await button(page, 'This route').click();
  await expect(report.getByLabel('World cargo')).toContainText('Copper ore', { timeout: 45_000 });
  await page.screenshot({ path: '.evidence/world-economy/provenance.png' });
});

test('buys copper from Tamar, reads both parties and marks the counter in the other view', async ({ page }) => {
  await enter(page);
  await interact(page, 'bank', 'Town Bank');
  await panel(page).getByLabel('Amount', { exact: true }).fill('14');
  await button(page, 'Get bank quote').click();
  await button(page, 'Exchange coins').click();
  await expect(panel(page).getByText('Coins exchanged', { exact: true }).first()).toBeVisible();
  await close(page);
  await guildLaneFromPlaza(page);
  await desk(page, 'guild-board');
  const shelf = panel(page).getByRole('article').filter({ hasText: 'Tamar’s Weighhouse' }).filter({ hasText: 'Buy goods' }).first();
  await shelf.getByRole('button', { name: 'Buy goods' }).click();
  const count = panel(page).getByLabel('Units', { exact: true });
  const quantity = Math.min(2, Number(await count.getAttribute('max')));
  await count.fill(String(quantity));
  async function purchase() {
    const response = page.waitForResponse(response => response.url().endsWith('/api/market')
      && response.request().postDataJSON().command.action?.type === 'fill');
    await button(page, 'Purchase').click();
    return response;
  }
  let receipt = await purchase();
  if (!receipt.ok()) {
    expect((await receipt.json()).error).toMatch(/shelf price changed/i);
    const quotedPrice = receipt.request().postDataJSON().command.action.expectedPrice;
    const total = panel(page).getByRole('form', { name: 'Review purchase' }).locator('[data-coin="GLASS"] strong');
    await expect(total).not.toHaveText(String(quotedPrice * quantity), { timeout: 12_000 });
    expect(Number(await total.innerText())).toBeLessThanOrEqual(13);
    receipt = await purchase();
  }
  expect(receipt.ok()).toBeTruthy();
  await close(page);
  await button(page, 'Market movements').click();
  const report = page.getByRole('dialog', { name: 'Market movements' });
  await button(page, 'Copper ore').click();
  await expect(report).toContainText('GLASS settled');
  await report.getByRole('button', { name: 'Recent trades' }).click();
  const bought = report.getByRole('article').filter({ hasText: /Caravanner .* bought from Tamar’s Weighhouse/ });
  await expect(bought.first()).toContainText(`Copper ore ×${quantity}`);
  await report.getByRole('button', { name: '7d' }).click();
  await expect(report.getByRole('img', { name: /[1-9]\d* units traded over the last 7d/ })).toBeVisible();
  await page.screenshot({ path: '.evidence/exchange-growth/movements.png' });
  await report.getByRole('button', { name: 'WIND' }).click();
  await expect(report).toContainText('No settled trades');
  await button(page, 'Close market movements').click();
  await button(page, '3D').click();
  await ready(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('KeyG');
  await expect(report).toBeVisible();
  await button(page, 'Copper ore').click();
  await button(page, 'Open orders').click();
  expect(await report.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: '.evidence/exchange-growth/movements-mobile.png' });
  await report.getByRole('button', { name: 'Mark Tamar’s Weighhouse on map' }).first().click();
  await expect(report).toBeHidden();
  await expect(page.getByRole('img', { name: 'Market compass, waypoint Tamar’s Weighhouse' })).toBeVisible();
});
