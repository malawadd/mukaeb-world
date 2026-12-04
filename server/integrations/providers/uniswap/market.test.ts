import { describe, expect, it } from 'vitest';
import { amountForOffer, readMarketConfig, usdc, weth } from './market';

describe('the fixed Uniswap test market', () => {
  it('uses the Sepolia WETH and USDC pool and validates the fee tier', () => {
    expect(readMarketConfig({})).toMatchObject({ tokenIn: weth, tokenOut: usdc, fee: 3000 });
    expect(() => readMarketConfig({ UNISWAP_POOL_FEE: '9' })).toThrow();
    expect(() => readMarketConfig({ UNISWAP_TOKEN_IN: usdc })).toThrow();
  });

  it('keeps offers integral and bounded in base units', () => {
    const { perTile } = readMarketConfig({});
    expect(amountForOffer(perTile, 10)).toBe(200_000_000_000_000n);
    for (const offer of [-1, 0, 1.5, 21]) expect(() => amountForOffer(perTile, offer)).toThrow();
    expect(() => amountForOffer(1_000_000_000_000_000n, 20)).toThrow();
  });
});
