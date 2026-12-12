import { expect, test } from '@playwright/test';
import type { MarketResponse } from '../src/market/protocol';

test.skip(process.env.MUKAEB_TEST_WORLD !== '1', 'Use a Practice Lab with the world simulation running.');

test('a Glasswind dispatch changes the shared road clock and the cistern reports its own demand', async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  const board = page.getByRole('region', { name: 'Practice dispatch office' });
  const world = page.getByRole('region', { name: 'Free Roam world' });
  const ready = () => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 40_000 });
  const stock = async () => {
    const response = await page.request.post('/api/market', {
      headers: { Origin: new URL(baseURL!).origin },
      data: { mode: 'fixture', command: { type: 'snapshot' } },
    });
    const data: MarketResponse = await response.json();
    const routes = data.state.guild!.world!;
    return { now: routes.now, shipment: routes.routes.find(r => r.item === 'glass-sand')!.shipment };
  };

  await page.goto('/#/market');
  await page.getByRole('button', { name: 'Market movements', exact: true }).click();
  const flows = page.getByRole('dialog', { name: 'Market movements' });
  await flows.getByRole('button', { name: 'Supply routes' }).click();
  await flows.getByRole('button', { name: 'Glass sand', exact: true }).click();
  await flows.getByRole('link', { name: 'Visit source' }).click();
  await ready();
  await expect(world).toHaveAttribute('data-district', 'flats');
  await expect(board.getByRole('button', { name: 'Glass sand' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready();
  await expect(board).toContainText('Glasswind sieve beds');
  await expect.poll(async () => {
    const { now, shipment } = await stock();
    return !!shipment && !shipment.expedited && shipment.arrivesAt - now > 14_000;
  }, { timeout: 95_000, intervals: [1_000, 2_000, 4_000] }).toBe(true);
  const before = (await stock()).shipment!;
  const fastLane = board.getByRole('button', { name: /Expedite/ });
  await expect(fastLane).toBeEnabled({ timeout: 7_000 });
  await page.screenshot({ path: '.evidence/world-economy/dispatch.png' });
  await fastLane.click();
  await expect(board).toContainText('Priority seal applied');
  const after = (await stock()).shipment!;
  expect(after.id).toBe(before.id);
  expect(after.expedited).toBe(true);
  expect(after.arrivesAt).toBeLessThan(before.arrivesAt);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(board.getByRole('button', { name: /Expedite/ })).toHaveCount(0);
  expect(await board.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: '.evidence/world-economy/dispatch-phone.png' });
  await board.getByRole('link', { name: 'Return to Caravan Exchange' }).click();
  await expect(page).toHaveURL(/#\/market$/);
  await page.goto('/#/free-roam/district/canyon?freight=1');
  await ready();
  await expect(board.getByRole('heading', { name: 'Storm filter' })).toBeVisible();
  await expect(board).toContainText('Canyon crews');
  await expect(board.getByRole('button', { name: /Expedite/ })).toHaveCount(0);
});
