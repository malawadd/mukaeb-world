import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import type { MarketCommand, MarketMode, MarketSettlement, MarketSnapshot } from '../src/market/protocol';
import { interact } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Start the market preview to run this browser test.');

test('refreshes the Testnet purse after closing a pending exchange', async ({ page }) => {
  const wallet = '0x0000000000000000000000000000000000000001';
  const transaction = '0x0000000000000000000000000000000000000002';
  const hash = `0x${'a'.repeat(64)}` as const;
  const original = { WIND: '100', GLASS: '0' };
  const exchanged = { WIND: '90', GLASS: '9.87158' };
  let settlement: MarketSettlement | undefined;
  let canConfirm = false;
  let balanceReads = 0;
  let receiptReads = 0;
  let otherTrade = false;

  await page.addInitScript(({ saved, wallet, hash }) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved));
    localStorage.setItem('mukaeb-world:market-first-person', 'off');
    let sends = 0;
    Object.defineProperty(window, 'ethereum', { value: { request({ method }: { method: string }) {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [wallet];
      if (method === 'eth_sendTransaction') {
        localStorage.setItem('test:market-sends', String(++sends));
        return hash;
      }
      throw new Error(`Unexpected wallet call ${method}`);
    } } });
  }, { saved: defaultAppearance, wallet, hash });

  await page.route('**/api/market', async (route) => {
    const { mode, command } = route.request().postDataJSON() as { mode: MarketMode; command: MarketCommand };
    const response = (balances = original, balanceBlock = 100): MarketSnapshot => ({
      mode,
      wallet: mode === 'testnet' ? wallet : null,
      balances: mode === 'testnet' ? balances : { WIND: '40', GLASS: '0' },
      balanceBlock: mode === 'testnet' ? balanceBlock : undefined,
      bag: { 'storm-filter': 0, 'salt-crate': 0 },
      stock: { 'storm-filter': 0, 'salt-crate': 3 },
      delivered: false,
      stall: null,
      operations: mode === 'testnet' && settlement ? [settlement] : [],
      live: { enabled: true, bank: true, checkout: false, worker: false, pools: ['standard'] },
    });
    switch (command.type) {
      case 'quote':
        return route.fulfill({ json: { state: response(), quote: {
          id: 'quote-1', pool: 'standard', from: 'WIND', to: 'GLASS', amount: 10, expected: '9.87158',
          minimum: '9.82', feeBps: 30, expiresAt: Date.now() + 120_000,
        } } });
      case 'exchange':
        settlement = {
          id: 'exchange-1', kind: 'exchange', status: 'ready', message: 'Ready for signature.',
          transactions: [{ to: transaction, data: '0x', value: '0x0', label: 'Exchange coins' }],
        };
        return route.fulfill({ json: { state: response(), settlement } });
      case 'receipt':
        expect(command).toEqual({ type: 'receipt', id: 'exchange-1', hash });
        receiptReads++;
        settlement = {
          id: command.id, hash, kind: 'exchange', status: canConfirm ? 'confirmed' : 'pending',
          message: canConfirm ? 'The bank verified your Sepolia exchange.' : 'Sepolia is confirming your order.',
        };
        return route.fulfill({ json: { state: response(), settlement } });
      case 'snapshot':
        if (mode === 'testnet' && settlement?.status === 'confirmed') {
          balanceReads++;
          if (otherTrade) return route.fulfill({ json: { state: response({ WIND: '89', GLASS: '10.81158' }, 102) } });
          if (balanceReads > 1) return route.fulfill({ json: { state: response(exchanged, 101) } });
        }
        return route.fulfill({ json: { state: response() } });
      default:
        return route.fulfill({ status: 400, json: { error: `Unexpected market action ${command.type}` } });
    }
  });

  await page.goto('/#/market');
  await expect(page.getByRole('region', { name: 'Caravan Exchange square' }))
    .toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const purse = page.getByLabel('Purse');
  await button('Market settings').click();
  await button('Testnet').click();
  await expect(button('Testnet')).toHaveAttribute('aria-pressed', 'true');
  await button('Close settings').click();
  await expect(purse.locator('[data-coin="WIND"] b')).toHaveText('100');
  await expect(purse.locator('[data-coin="GLASS"] b')).toHaveText('0');

  await interact(page, 'bank', 'Town Bank');
  await button('Get bank quote').click();
  await expect(page.getByRole('region', { name: 'Bank quote' })).toContainText('Minimum received', { timeout: 8_000 });
  await button('Exchange coins').click();
  await button('Sign with wallet').click();
  await expect(page.getByRole('region', { name: 'Bank exchange' })).toContainText('Awaiting receipt');
  await button('Close').click();
  await expect(page.getByRole('heading', { name: 'Town Bank' })).toHaveCount(0);
  canConfirm = true;

  await expect(purse.locator('[data-coin="WIND"] b')).toHaveText('90', { timeout: 25_000 });
  await expect(purse.locator('[data-coin="GLASS"] b')).toHaveText('9.87158');
  expect(receiptReads).toBeGreaterThanOrEqual(2);
  expect(balanceReads).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => localStorage.getItem('test:market-sends'))).toBe('1');

  otherTrade = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(purse.locator('[data-coin="WIND"] b')).toHaveText('89', { timeout: 3_000 });
  await expect(purse.locator('[data-coin="GLASS"] b')).toHaveText('10.81158');
});
