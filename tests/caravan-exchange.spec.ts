import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import type { MarketCommand, MarketSettlement, MarketSnapshot } from '../src/market/protocol';
import { actor, interact, walk } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Start the fixture market with a fresh MARKET_DATA_DIRECTORY to run these tests.');
const recording = process.env.MUKAEB_RECORD_MARKET === '1';
test.use(recording ? { viewport: { width: 1280, height: 720 }, video: { mode: 'on', size: { width: 1280, height: 720 } } }
  : { viewport: { width: 1000, height: 720 } });

const square = (page: Page) => page.getByRole('region', { name: 'Caravan Exchange square' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const ready = (page: Page) => expect(square(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
const holdShot = (page: Page, milliseconds: number) => recording ? page.waitForTimeout(milliseconds) : Promise.resolve();

async function enter(page: Page, firstPerson = false) {
  await page.addInitScript(({ saved, firstPerson }) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved));
    if (!firstPerson) localStorage.setItem('mukaeb-world:market-first-person', 'off');
  }, { saved: { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo' }, firstPerson });
  await page.goto('/');
  await holdShot(page, 4000);
  await page.getByRole('link', { name: 'Caravan Exchange' }).click();
  await ready(page);
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
}

test('a first-time visitor enters the exchange from the main menu and can return after a reload', async ({ page }) => {
  await page.goto('/');
  const entry = page.getByRole('link', { name: 'Caravan Exchange', exact: true });
  await expect(entry).toBeVisible();
  await entry.click();
  await ready(page);
  await expect(page.getByRole('button', { name: 'Market movements' })).toBeVisible();
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
  await page.reload();
  await ready(page);
  await button(page, 'Title menu').click();
  await expect(entry).toBeVisible();
});

test('runs a market shift, keeps the bank quote when changing view, and finds the stall registrar', async ({ page }, evidence) => {
  test.setTimeout(240_000);
  await enter(page);
  await expect(page.getByRole('img', { name: 'Market compass' })).toBeVisible();
  await expect(button(page, 'Testnet')).toHaveCount(0);
  await expect(button(page, 'Ledger')).toHaveCount(0);
  await expect(button(page, 'Talk to Glasswind outfitter')).toHaveCount(0);
  await page.screenshot({ path: evidence.outputPath('market-arrival.png') });
  await holdShot(page, 7000);
  await interact(page, 'glasswind', 'Glasswind Outfitter');
  await expect(page.getByText('Sold out', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Talk to the merchant')).toHaveCount(0);
  await page.screenshot({ path: evidence.outputPath('market-shop.png') });
  await holdShot(page, 5000);
  await button(page, 'Ask the merchant').click();
  await page.getByLabel('Talk to the merchant').fill('Can you supply a storm filter?');
  await button(page, 'Ask').click();
  await expect(page.locator('[aria-labelledby="market-counter"]').getByRole('status')).toBeVisible();
  await holdShot(page, 6500);
  await button(page, 'Ask worker to restock').click();
  await expect(page.getByRole('region', { name: 'Procurement' })).toContainText('Crate unloaded');
  await expect(square(page)).toHaveAttribute('data-stocked', 'true');
  await holdShot(page, 9000);
  await page.screenshot({ path: evidence.outputPath('restock-2d.png') });
  await button(page, 'Close').click();

  await interact(page, 'bank', 'Town Bank');
  await button(page, 'Treasury reserve').click();
  await button(page, 'Get bank quote').click();
  await expect(page.getByRole('region', { name: 'Bank quote' })).toContainText('Minimum received');
  const x = await actor(page).getAttribute('data-market-x');
  const z = await actor(page).getAttribute('data-market-z');
  await button(page, '3D').click();
  await ready(page);
  await expect(actor(page)).toHaveAttribute('data-market-x', x!);
  await expect(actor(page)).toHaveAttribute('data-market-z', z!);
  await expect(button(page, 'Treasury reserve')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Bank quote' })).toBeVisible();
  await holdShot(page, 12000);
  await page.screenshot({ path: evidence.outputPath('bank-3d.png') });
  await button(page, 'Exchange coins').click();
  await expect(page.getByRole('region', { name: 'Bank exchange' })).toContainText('Coins exchanged');
  await holdShot(page, 8000);
  await button(page, 'Close').click();
  await walk(page, 'z', -5.8);
  await button(page, '2.5D').click();
  await ready(page);

  await interact(page, 'glasswind', 'Glasswind Outfitter');
  await button(page, 'Ask for an offer').click();
  await expect(page.getByRole('region', { name: 'Merchant offer' })).toContainText('5 GLASS');
  await holdShot(page, 7000);
  await button(page, 'Accept offer').click();
  await expect(page.getByRole('region', { name: 'Shop purchase' })).toContainText('Item purchased');
  await holdShot(page, 4500);
  await button(page, 'Close').click();

  await interact(page, 'rack', 'Freight Rack');
  await button(page, 'Hand over storm filter').click();
  await expect(page.getByText('Caravan cleared', { exact: true })).toBeVisible();
  await holdShot(page, 9000);
  await button(page, 'Close').click();
  await interact(page, 'stall', 'Caravan Stall');
  await button(page, 'Mark the Guild Registrar').click();
  await button(page, 'Close').click();
  await expect(button(page, 'Clear waypoint')).toBeVisible();
  await holdShot(page, 9500);

  await page.reload();
  await ready(page);
  await expect(page.getByText('Caravan cleared', { exact: true })).toBeVisible();
  await page.keyboard.press('KeyB');
  await expect(page.getByRole('heading', { name: 'Satchel' })).toBeVisible();
  await button(page, 'Ledger').click();
  await expect(page.getByRole('region', { name: 'Market ledger' }).getByText('Fixture confirmed')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Satchel' })).toHaveCount(0);
  await holdShot(page, 8000);

});

test('does not send a prepared swap on the wrong chain or from another wallet', async ({ page }) => {
  const expectedWallet = '0x0000000000000000000000000000000000000001';
  const otherWallet = '0x0000000000000000000000000000000000000002';
  await page.addInitScript(({ otherWallet }) => {
    Object.defineProperty(window, 'ethereum', { value: { request({ method }: { method: string }) {
      if (method === 'eth_chainId') return localStorage.getItem('test:market-chain') ?? '0x1';
      if (method === 'eth_accounts') return [otherWallet];
      if (method === 'eth_sendTransaction') localStorage.setItem('test:market-sent', 'yes');
      throw new Error('Unexpected wallet call');
    } } });
  }, { otherWallet });
  await page.route('**/api/market', async (route) => {
    const { mode, command } = route.request().postDataJSON() as { mode: string; command: MarketCommand };
    if (mode === 'fixture') {
      const response = await route.fetch();
      const snapshot = await response.json();
      snapshot.state.live.enabled = true;
      return route.fulfill({ response, json: snapshot });
    }
    const state: MarketSnapshot = { mode: 'testnet', wallet: expectedWallet, bag: { 'storm-filter': 0, 'salt-crate': 0 },
      stock: { 'storm-filter': 0, 'salt-crate': 3 }, balances: { WIND: '40', GLASS: '0' },
      delivered: false, stall: null, operations: [], live: { bank: true, checkout: false, worker: false, pools: ['standard'] } };
    const expiresAt = Date.now() + 120_000;
    if (command.type === 'quote') return route.fulfill({ json: { state, quote: {
      id: 'quote-1', pool: 'standard', from: 'WIND', to: 'GLASS', amount: 10, expected: '9.87', minimum: '9.82', feeBps: 30, expiresAt,
    } } });
    if (command.type === 'exchange') {
      const settlement: MarketSettlement = {
        id: 'exchange-1', kind: 'exchange', status: 'ready', message: 'Ready for signature.',
        transactions: [{ to: otherWallet, data: '0x', value: '0x0', label: 'Exchange coins' }],
      };
      state.operations = [settlement];
      return route.fulfill({ json: { state, settlement } });
    }
    return route.fulfill({ json: { state } });
  });
  await enter(page);
  await button(page, 'Market settings').click();
  await button(page, 'Testnet').click();
  await expect(button(page, 'Testnet')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Close settings').click();
  await interact(page, 'bank', 'Town Bank');
  await button(page, 'Get bank quote').click();
  await button(page, 'Exchange coins').click();
  await button(page, 'Sign with wallet').click();
  await expect(page.getByRole('alert')).toContainText('Switch the wallet to Ethereum Sepolia');
  await page.evaluate(() => localStorage.setItem('test:market-chain', '0xaa36a7'));
  await button(page, 'Sign with wallet').click();
  await expect(page.getByRole('alert')).toContainText('Reconnect the same wallet');
  expect(await page.evaluate(() => localStorage.getItem('test:market-sent'))).toBeNull();
});

test('recovers a practice session when the running Lab does not have a market route', async ({ page }) => {
  await page.route('**/api/market', (route) => route.fulfill({ status: 404, json: { error: 'Lab endpoint was not found.' } }), { times: 1 });
  await page.addInitScript((saved) => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved)), defaultAppearance);
  await page.goto('/#/market');
  await expect(page.getByRole('alert')).toContainText(/dev:lab/);
  await button(page, 'Retry market').click();
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test.describe('touch market controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('walks to the bank by touch and keeps its controls in both views', async ({ page }, evidence) => {
    await enter(page);
    await page.screenshot({ path: evidence.outputPath('market-touch.png') });
    const touch = await page.context().newCDPSession(page);
    async function hold(direction: string, axis: 'x' | 'z', target: number) {
      const point = await button(page, `Move ${direction}`).boundingBox();
      if (!point) throw new Error('No touch movement target');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart',
        touchPoints: [{ x: point.x + point.width / 2, y: point.y + point.height / 2 }] });
      try {
        await page.waitForFunction(({ axis, target }) => {
          const position = Number(document.querySelector('[data-market-x]')?.getAttribute(`data-market-${axis}`));
          return axis === 'x' ? position >= target : position <= target;
        }, { axis, target }, { timeout: 16_000 });
      } finally { await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    }
    try {
      await hold('right', 'x', 1);
      await hold('up', 'z', -6.75);
    } finally { await touch.detach(); }
    await button(page, 'Talk to the bank teller').tap();
    await expect(page.getByRole('heading', { name: 'Town Bank' })).toBeVisible();
    await button(page, '3D').tap();
    await ready(page);
    await expect(page.getByRole('heading', { name: 'Town Bank' })).toBeVisible();
    await expect(button(page, 'Get bank quote')).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.screenshot({ path: evidence.outputPath('market-touch-bank.png') });
  });
});

test('visits the Mint in first person, claims twice, and keeps the camera preference', async ({ page }, evidence) => {
  await enter(page, true);
  await interact(page, 'faucet', 'Caravan Mint');
  await expect(square(page)).toHaveAttribute('data-conversation-camera', 'first-person');
  await expect(square(page)).toHaveAttribute('data-market-view', 'perspective');
  await ready(page);
  await page.screenshot({ path: evidence.outputPath('caravan-mint-first-person.png') });
  await button(page, 'Claim 100 WIND').click();
  await expect(page.getByLabel('Purse')).toContainText('140 WIND');
  await expect(page.getByRole('region', { name: 'Travel credit' })).toContainText('Marks delivered');
  await page.keyboard.press('Escape');
  await expect(square(page)).toHaveAttribute('data-market-view', 'overhead');
  await ready(page);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'Caravan Mint' })).toBeVisible();
  await button(page, 'Claim 100 WIND').click();
  await expect(page.getByLabel('Purse')).toContainText('240 WIND');

  await button(page, 'Market settings').click();
  const cameraSetting = page.getByRole('switch', { name: 'First-person conversations' });
  await expect(cameraSetting).toHaveAttribute('aria-checked', 'true');
  await cameraSetting.click();
  await button(page, 'Close settings').click();
  await expect(page.getByRole('heading', { name: 'Caravan Mint' })).toBeVisible();
  await expect(square(page)).toHaveAttribute('data-conversation-camera', 'roam');
  await page.reload();
  await ready(page);
  await expect(page.getByLabel('Purse')).toContainText('240 WIND');
  await button(page, 'Market settings').click();
  await expect(cameraSetting).toHaveAttribute('aria-checked', 'false');
});

test('keeps the Windscar shelf and trade usable in the narrow workbench', async ({ page }, evidence) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page, true);
  await interact(page, 'windscar', 'Windscar Provisioner');
  await ready(page);
  const counter = page.locator('[aria-labelledby="market-counter"]');
  await expect(counter).toHaveAttribute('data-shop-workspace', 'true');
  await expect(counter.getByRole('heading', { name: 'Salt crate' })).toBeVisible();
  await expect(counter.getByText('3 on the shelf')).toBeVisible();
  const fits = await counter.evaluate((element) => element.scrollWidth <= element.clientWidth + 1);
  expect(fits).toBe(true);
  await button(page, 'Ask for an offer').click();
  await expect(counter.getByRole('region', { name: 'Merchant offer' })).toContainText('4 WIND');
  await page.screenshot({ path: evidence.outputPath('windscar-mobile-workbench.png') });
  await button(page, 'Accept offer').click();
  await expect(counter.getByRole('region', { name: 'Shop purchase' })).toContainText('Item purchased');
  await expect(counter.getByText('2 on the shelf')).toBeVisible();
  await expect(page.getByLabel('Purse')).toContainText('36 WIND');
});
