import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { guildEntrance, guildPitches, guildWorkBays, pitchFacing } from '../src/market/guild/guildLayout';
import { aisleX, align, avenueZ, button, close, desk, enter, guildLaneFromPlaza, panel, ready, square } from './helpers/guild';
import { actor, interact, walk } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Run with a fresh Practice market journal.');
const hallFrontZ = -10.64;
const doorwayZ = -12.95;
const northPitchRowZ = -16.1;
const southPitchRowZ = -9.75;

async function bankFunds(page: Page, amount: number) {
  await interact(page, 'bank', 'Town Bank');
  await panel(page).getByLabel('Amount', { exact: true }).fill(String(amount));
  await button(page, 'Get bank quote').click();
  await button(page, 'Exchange coins').click();
  await expect(panel(page).getByText('Coins exchanged', { exact: true }).first()).toBeVisible();
  await close(page);
}

async function freight(page: Page) {
  await interact(page, 'rack', 'Freight Rack');
  await button(page, 'Collect starter cargo').click();
  await expect(panel(page).getByText('Starter cargo collected.')).toBeVisible();
  await close(page);
}

async function guildLaneFromBank(page: Page) {
  await walk(page, 'x', aisleX);
}

async function pitch(page: Page, number: number) {
  const place = guildPitches.find((pitch) => pitch.pitch === number)!;
  await walk(page, 'x', aisleX);
  await walk(page, 'z', hallFrontZ);
  await walk(page, 'x', place.x);
  await walk(page, 'z', pitchFacing(place.pitch) < 0 ? southPitchRowZ : northPitchRowZ);
  await openPitch(page, number);
}

async function openPitch(page: Page, number: number) {
  await expect(button(page, `Visit Pitch ${number}`)).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(panel(page).getByRole('heading', { name: `Pitch ${number}`, exact: true })).toBeVisible();
}

async function mandate(page: Page, instruction: string) {
  await panel(page).getByLabel('Give the clerk instructions').fill(instruction);
  await button(page, 'Draft mandate').click();
  await expect(panel(page).getByRole('heading', { name: 'Review mandate' })).toBeVisible();
  await button(page, 'Approve mandate').click();
  await expect(panel(page).getByRole('heading', { name: 'Review mandate' })).toHaveCount(0);
}

async function touchWalk(page: Page, cdp: CDPSession, direction: 'up' | 'left' | 'right', destination: number) {
  const area = await button(page, `Move ${direction}`).boundingBox();
  expect(area).toBeTruthy();
  const axis = direction === 'up' ? 'z' : 'x';
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart',
    touchPoints: [{ x: area!.x + area!.width / 2, y: area!.y + area!.height / 2 }] });
  try {
    const moved = expect.poll(async () => Number(await actor(page).getAttribute(`data-market-${axis}`)),
      { timeout: 25_000, intervals: [16, 24, 32, 48] });
    if (direction === 'right') await moved.toBeGreaterThan(destination);
    else await moved.toBeLessThan(destination);
  } finally {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

test('two adventurers settle part of a listing and funded demand, then check the Guild ledger', async ({ page, browser }) => {
  test.setTimeout(250_000);
  const stamp = Date.now().toString(36);
  const shopName = `Copper Dune ${stamp}`;
  await enter(page);
  await button(page, 'Mark Traders Guild on map').click();
  await expect(page.getByRole('img', { name: /waypoint Traders Guild/ })).toBeVisible();
  await freight(page);
  await bankFunds(page, 25);
  await guildLaneFromBank(page);
  await page.screenshot({ path: '.evidence/traders-guild/guild-entrance-2-5d.png' });
  await desk(page, 'guild-registrar');
  await button(page, '1 Vacant').click();
  await panel(page).getByLabel('Shop name').fill(shopName);
  await button(page, 'Buy license · 10 GLASS').click();
  await expect(panel(page).getByText('Licensed stall')).toBeVisible();
  await button(page, 'Mark my stall').click();
  await button(page, '3D').click();
  await ready(page);
  await expect(square(page)).toHaveAttribute('data-market-view', 'perspective');
  await expect(panel(page).getByText(shopName, { exact: true })).toBeVisible();
  await page.screenshot({ path: '.evidence/traders-guild/registrar-3d.png' });
  await close(page);
  await pitch(page, 1);
  await button(page, 'Stock').click();
  await panel(page).getByRole('button', { name: 'Stock 4', exact: true }).click();
  await expect(panel(page).getByText('4 in shop')).toBeVisible();
  await button(page, 'Vault').click();
  await button(page, 'Fund vault').click();
  await expect(panel(page).getByRole('status')).toContainText(/fund/i);
  await button(page, 'Clerk').click();
  await mandate(page, 'sell 4 rough hide at 4 GLASS');
  await mandate(page, 'buy 4 glass sand at 1 GLASS');
  await mandate(page, 'budget 4 GLASS');
  await mandate(page, 'resume');
  await button(page, 'Send clerk to market').click();
  await expect(panel(page).getByRole('status')).toContainText('posted 2');
  await button(page, 'Ask clerk for freight quote').click();
  await expect(panel(page).getByRole('status')).toContainText('covered freight recommended');
  await page.screenshot({ path: '.evidence/traders-guild/stall-clerk-3d.png' });

  const buyerContext = await browser.newContext();
  try {
    const buyer = await buyerContext.newPage();
    await enter(buyer);
    await freight(buyer);
    await bankFunds(buyer, 10);
    await guildLaneFromBank(buyer);
    await pitch(buyer, 1);
    await button(buyer, 'Buy goods').click();
    await panel(buyer).getByLabel('Units', { exact: true }).fill('2');
    await button(buyer, 'Purchase').click();
    await expect(panel(buyer).getByText('2 left', { exact: true })).toBeVisible();
    await button(buyer, 'Funded demand').click();
    await button(buyer, 'Deliver goods').click();
    await panel(buyer).getByLabel('Units', { exact: true }).fill('2');
    await button(buyer, 'Sell').click();
    await expect(panel(buyer).getByText('2 left', { exact: true })).toBeVisible();
    await close(buyer);
    await walk(buyer, 'z', hallFrontZ);
    await desk(buyer, 'guild-directory');
    await panel(buyer).getByLabel('Find a shop').fill(shopName);
    await expect(panel(buyer).getByText('Rough hide × 2')).toBeVisible();
    await expect(panel(buyer).getByText('Glass sand × 2')).toBeVisible();
    await button(buyer, 'Mark on map').click();
    await close(buyer);
    await expect(buyer.getByRole('img', { name: `Market compass, waypoint ${shopName}` })).toBeVisible();
    await desk(buyer, 'guild-board');
    await expect(panel(buyer).getByText('Rough hide')).toBeVisible();
    await close(buyer);
    await desk(buyer, 'guild-ledger');
    await expect(panel(buyer).getByRole('table', { name: 'Confirmed trade volume · GLASS' })).toBeVisible();
    await expect(panel(buyer).getByText(`${shopName} sold`, { exact: false })).toBeVisible();
    await expect(panel(buyer).getByText(`${shopName} bought`, { exact: false })).toBeVisible();
    await buyer.screenshot({ path: '.evidence/traders-guild/ledger-2-5d.png' });
  } finally { await buyerContext.close(); }
});

test('walks the open Guild approach in both views and reaches all six pitches', async ({ page }) => {
  await enter(page);
  const start = await actor(page).getAttribute('data-market-z');
  await page.keyboard.press('KeyM');
  const atlas = page.getByRole('dialog', { name: 'Market map' });
  await expect(atlas).toBeVisible();
  await atlas.getByRole('button', { name: 'Select Traders Guild on map', exact: true }).click();
  await expect(atlas.getByText('Main doors off the bank forecourt')).toBeVisible();
  await page.screenshot({ path: '.evidence/guild-at-work/guild-market-map.png' });
  await atlas.getByRole('button', { name: 'Follow route', exact: true }).click();
  await expect(atlas).toBeHidden();
  const compass = page.getByRole('img', { name: 'Market compass, waypoint Traders Guild' });
  await expect(compass).toHaveAttribute('data-route-status', 'active');
  await expect(actor(page)).toHaveAttribute('data-market-z', start!);
  await guildLaneFromPlaza(page);
  await align(page, 'x', aisleX - 1.15, .42);
  await walk(page, 'z', doorwayZ);
  await walk(page, 'x', guildWorkBays['guild-registrar'].publicPoint.x);
  await expect(button(page, 'Visit Registrar')).toBeVisible();
  await page.screenshot({ path: '.evidence/guild-at-work/guild-doorway-2-5d.png' });

  await align(page, 'x', aisleX, .6);
  await walk(page, 'z', guildEntrance.z);
  await expect(compass).toHaveAttribute('data-route-status', 'arrived');
  await walk(page, 'z', avenueZ);
  await button(page, '3D').click();
  await ready(page);
  await expect(square(page)).toHaveAttribute('data-market-view', 'perspective');
  await align(page, 'x', aisleX + 1.15, .42);
  await walk(page, 'z', -8.65);
  await page.screenshot({ path: '.evidence/guild-at-work/guild-avenue-3d.png' });
  await walk(page, 'z', doorwayZ);
  await walk(page, 'x', guildWorkBays['guild-directory'].publicPoint.x);
  await expect(button(page, 'Visit Shop Directory')).toBeVisible();
  await page.screenshot({ path: '.evidence/guild-at-work/guild-doorway-3d.png' });
  await button(page, 'Clear waypoint').click();
  await expect(page.getByRole('img', { name: 'Market compass', exact: true })).toBeVisible();

  await pitch(page, 1);
  await close(page);
  for (const place of guildPitches.slice(1, 3)) {
    await walk(page, 'x', place.x);
    await openPitch(page, place.pitch!);
    await close(page);
  }
  await walk(page, 'z', southPitchRowZ);
  await button(page, '2.5D').click();
  await ready(page);
  for (const place of guildPitches.slice(3).reverse()) {
    await walk(page, 'x', place.x);
    await openPitch(page, place.pitch!);
    await close(page);
  }
  await page.screenshot({ path: '.evidence/guild-at-work/pitch-court-2-5d.png' });
});

test.describe('touch exploration', () => {
  test.use({ hasTouch: true, viewport: { width: 430, height: 780 } });
  test('reaches the registrar with the touch controls', async ({ page, context }) => {
    await enter(page);
    const cdp = await context.newCDPSession(page);
    await touchWalk(page, cdp, 'up', avenueZ);
    await touchWalk(page, cdp, 'right', aisleX - .15);
    await touchWalk(page, cdp, 'up', guildWorkBays['guild-registrar'].publicPoint.z + .5);
    await touchWalk(page, cdp, 'left', guildWorkBays['guild-registrar'].publicPoint.x + .02);
    await button(page, 'Visit Registrar').tap();
    await expect(panel(page).getByRole('heading', { name: 'Registrar' })).toBeVisible();
    await page.screenshot({ path: '.evidence/guild-at-work/registrar-touch.png' });
    await button(page, '3D').tap();
    await ready(page);
    await expect(panel(page).getByRole('heading', { name: 'Registrar' })).toBeVisible();
    await button(page, 'Close').tap();
    await touchWalk(page, cdp, 'right', guildWorkBays['guild-directory'].publicPoint.x - .02);
    await button(page, 'Visit Shop Directory').tap();
    await expect(panel(page).getByRole('heading', { name: 'Shop Directory' })).toBeVisible();
    await page.screenshot({ path: '.evidence/guild-at-work/directory-touch-3d.png' });
  });
});
