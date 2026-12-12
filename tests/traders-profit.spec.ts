import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { guildPitches } from '../src/market/guild/guildLayout';
import type { MarketCommand, MarketResponse } from '../src/market/protocol';
import { button, close, guildLaneFromPlaza, panel, ready } from './helpers/guild';
import { walk } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Run with a fresh Practice market journal.');

test('shelf caps and a paid shift lead to a purchase and resale while the owner is away', async ({ page, baseURL }) => {
  test.setTimeout(155_000);
  async function act(command: MarketCommand): Promise<MarketResponse> {
    const result = await page.request.post('/api/market', {
      headers: { Origin: new URL(baseURL!).origin }, data: { mode: 'fixture', command },
    });
    expect(result.ok()).toBeTruthy();
    return result.json();
  }

  const quote = await act({ type: 'quote', amount: 25, from: 'WIND', pool: 'standard' });
  const { state } = await act({ type: 'exchange', quoteId: quote.quote!.id });
  const site = guildPitches.find((spot) => spot.pitch && spot.pitch <= 3 && !state.guild!.shops.some(s => s.pitch === spot.pitch));
  if (!site?.pitch) throw new Error('Run the profit scenario with a vacant north pitch in a fresh Practice journal.');
  const name = 'Amber Loom ' + randomUUID().slice(0, 5);
  await act({ type: 'guild', action: { type: 'license', name, id: randomUUID(), pitch: site.pitch } });
  await page.goto('/#/market');
  await ready(page);
  await button(page, 'Mark my shop on map').click();
  await expect(page.getByRole('img', { name: new RegExp('waypoint ' + name) })).toBeVisible();
  await guildLaneFromPlaza(page);
  await walk(page, 'z', -10.51);
  await walk(page, 'x', site.x);
  await walk(page, 'z', -16.1);
  await page.keyboard.press('KeyE');
  await button(page, 'Treasury').click();
  await button(page, 'Fund vault').click();
  await button(page, 'Use shelf prices').click();
  await expect(panel(page).getByLabel('Spending limit')).toHaveValue('10');
  await expect(panel(page).getByLabel('Max per glass sand')).toHaveValue('2');
  await button(page, 'Approve trading limit').click();
  await button(page, 'Brief clerk →').click();
  await button(page, 'Hire clerk · 1 WIND').click();
  await button(page, 'Maximize profit').click();
  await expect(button(page, 'Start goal')).toBeEnabled();
  await button(page, 'Start goal').click();
  await expect(button(page, 'Pause goal')).toBeVisible();
  await close(page);
  await button(page, '3D').click();
  await ready(page);
  await expect(page.getByRole('button', { name: /^Your shop sold/ })).toBeVisible({ timeout: 50_000 });
  await page.keyboard.press('KeyE');
  await button(page, 'Orders').click();
  await expect(panel(page).getByText('Bought', { exact: true })).toBeVisible();
  await expect(panel(page).getByText('Sold', { exact: true })).toBeVisible();
  await page.screenshot({ path: '.evidence/living-exchange/settled-orders.png' });
  const shop = (await act({ type: 'snapshot' })).state.guild!.own!;
  expect(shop.available.GLASS).toBe(12);
  expect(shop.reserved.GLASS).toBe(0);
  await button(page, 'Clerk').click();
  await button(page, 'Pause goal').click();
  await expect(button(page, 'Resume goal')).toBeVisible();
});
