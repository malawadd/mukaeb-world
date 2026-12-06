import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { marketDefinition, type MarketCommand, type MarketSettlement, type MarketSnapshot, type MarketStation } from '../src/market/protocol';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Start the fixture market with a fresh MARKET_DATA_DIRECTORY to run these tests.');
const recording = process.env.MUKAEB_RECORD_MARKET === '1';
test.use(recording ? { viewport: { width: 1280, height: 720 }, video: { mode: 'on', size: { width: 1280, height: 720 } } }
  : { viewport: { width: 1000, height: 720 } });

const square = (page: Page) => page.getByRole('region', { name: 'Caravan Exchange square' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const actor = (page: Page) => page.locator('[data-market-x]');
const ready = (page: Page) => expect(square(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
const holdShot = (page: Page, milliseconds: number) => recording ? page.waitForTimeout(milliseconds) : Promise.resolve();

async function enter(page: Page) {
  await page.addInitScript((saved) => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved)),
    { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo' });
  await page.goto('/');
  await holdShot(page, 4000);
  await page.getByRole('link', { name: 'Caravan Exchange' }).click();
  await ready(page);
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
}

async function walk(page: Page, axis: 'x' | 'z', limit: number) {
  const coordinate = axis === 'x' ? 'marketX' : 'marketZ';
  const start = await actor(page).evaluate((element, key) => Number((element as HTMLElement).dataset[key]), coordinate);
  if (Math.abs(start - limit) < .16) return;
  const increasing = start < limit;
  const key = axis === 'x' ? (increasing ? 'KeyD' : 'KeyA') : (increasing ? 'KeyS' : 'KeyW');
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ coordinate, limit, increasing }) => {
      const mover = document.querySelector<HTMLElement>('[data-market-x]');
      const point = Number(mover?.dataset[coordinate]);
      return increasing ? point >= limit : point <= limit;
    }, { coordinate, limit, increasing }, { timeout: 15_000 });
  } finally { await page.keyboard.up(key); }
}

async function interact(page: Page, station: MarketStation, title: string) {
  const { x, z } = marketDefinition.positions[station];
  await walk(page, 'z', z + (station === 'rack' ? -.85 : .95));
  await walk(page, 'x', x);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}

async function buyCoins(page: Page) {
  await button(page, 'Get bank quote').click();
  await expect(page.getByRole('region', { name: 'Bank quote' })).toContainText('Minimum received');
  await button(page, 'Exchange coins').click();
  await expect(page.getByRole('region', { name: 'Bank exchange' })).toContainText('Fixture confirmed');
}

test('runs a market shift, keeps the bank quote when changing view, and sells from a claimed stall', async ({ page }, evidence) => {
  if (recording) test.setTimeout(240_000);
  await enter(page);
  await holdShot(page, 7000);
  await interact(page, 'glasswind', 'Glasswind Outfitter');
  await holdShot(page, 5000);
  await page.getByLabel('Talk to the merchant').fill('Can you supply a storm filter?');
  await button(page, 'Ask').click();
  await expect(page.locator('[aria-labelledby="market-counter"]').getByRole('status')).toBeVisible();
  await holdShot(page, 6500);
  await button(page, 'Ask worker to restock').click();
  await expect(page.getByRole('region', { name: 'Procurement' })).toContainText('Fixture confirmed');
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
  await expect(page.getByRole('region', { name: 'Bank exchange' })).toContainText('Fixture confirmed');
  await holdShot(page, 8000);
  await button(page, 'Close').click();

  await interact(page, 'glasswind', 'Glasswind Outfitter');
  await button(page, 'Ask for an offer').click();
  await expect(page.getByRole('region', { name: 'Merchant offer' })).toContainText('5 GLASS');
  await holdShot(page, 7000);
  await button(page, 'Accept offer').click();
  await expect(page.getByRole('region', { name: 'Shop purchase' })).toContainText('Fixture confirmed');
  await holdShot(page, 4500);
  await button(page, 'Close').click();

  await interact(page, 'rack', 'Freight Rack');
  await button(page, 'Hand over storm filter').click();
  await expect(page.getByText('Caravan cleared', { exact: true })).toBeVisible();
  await holdShot(page, 9000);
  await button(page, 'Close').click();
  await interact(page, 'stall', 'Caravan Stall');
  await button(page, 'Claim this stall').click();
  await button(page, 'Assign agent clerk').click();
  await button(page, 'Put on the shelf').click();
  await expect(page.getByText('Salt crate · 6 GLASS', { exact: true })).toBeVisible();
  await page.getByLabel('Price in GLASS').fill('7');
  await button(page, 'Update asking price').click();
  await expect(page.getByText('Salt crate · 7 GLASS', { exact: true })).toBeVisible();
  await holdShot(page, 9500);

  await page.reload();
  await ready(page);
  await expect(page.getByText('Caravan cleared', { exact: true })).toBeVisible();
  await button(page, 'Ledger').click();
  await expect(page.getByRole('region', { name: 'Market ledger' }).getByText('Fixture confirmed')).toHaveCount(3);
  await holdShot(page, 8000);

  await page.context().clearCookies();
  await page.reload();
  await ready(page);
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
  await interact(page, 'bank', 'Town Bank');
  await buyCoins(page);
  await button(page, 'Close').click();
  await interact(page, 'stall', 'Caravan Stall');
  await button(page, 'Ask for an offer').click();
  await expect(page.getByRole('region', { name: 'Merchant offer' })).toContainText('7 GLASS');
  await button(page, 'Accept offer').click();
  await expect(page.getByRole('region', { name: 'Shop purchase' })).toContainText('Fixture confirmed');
  await expect(button(page, 'Ask for an offer')).toHaveCount(0);
  await holdShot(page, 7000);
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
  await page.route('**/api/market', (route) => {
    const { mode, command } = route.request().postDataJSON() as { mode: string; command: MarketCommand };
    if (mode === 'fixture') return route.continue();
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
  await button(page, 'Testnet').click();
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

test.describe('touch market controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('walks to the bank by touch and keeps its controls in both views', async ({ page }) => {
    await enter(page);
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
      await hold('right', 'x', 2);
      await hold('up', 'z', -1.15);
    } finally { await touch.detach(); }
    await button(page, 'Talk to the bank teller').tap();
    await expect(page.getByRole('heading', { name: 'Town Bank' })).toBeVisible();
    await button(page, '3D').tap();
    await ready(page);
    await expect(page.getByRole('heading', { name: 'Town Bank' })).toBeVisible();
    await expect(button(page, 'Get bank quote')).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
