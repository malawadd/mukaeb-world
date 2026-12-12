import { expect, type Page } from '@playwright/test';
import { marketDefinition, type MarketStation } from '../../src/market/protocol';

export const actor = (page: Page) => page.locator('[data-market-x]');

export async function walk(page: Page, axis: 'x' | 'z', limit: number) {
  const coordinate = axis === 'x' ? 'marketX' : 'marketZ';
  const start = await actor(page).evaluate((element, key) => Number((element as HTMLElement).dataset[key]), coordinate);
  if (Math.abs(start - limit) < .16) return;
  const increasing = start < limit;
  const key = axis === 'x' ? (increasing ? 'KeyD' : 'KeyA') : (increasing ? 'KeyS' : 'KeyW');
  await actor(page).evaluate((element, { axis, coordinate, limit, increasing, key }) => {
    const mover = element as HTMLElement;
    const stop = new MutationObserver(() => {
      const point = Number(mover.dataset[coordinate]);
      if (increasing ? point < limit : point > limit) return;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      stop.disconnect();
    });
    stop.observe(mover, { attributes: true, attributeFilter: [`data-market-${axis}`] });
    window.setTimeout(() => stop.disconnect(), 25_000);
  }, { axis, coordinate, limit, increasing, key });
  await page.keyboard.down(key);
  try {
    // React can replace the canvas while retaining the avatar's position. Check game coordinates
    // on the current element rather than an arrival flag left on the previous one.
    await expect.poll(async () => {
      const point = Number(await actor(page).getAttribute(`data-market-${axis}`));
      return increasing ? point >= limit : point <= limit;
    }, { timeout: 25_000, intervals: [20, 40, 80], message: `Walking to ${axis}=${limit}` }).toBe(true);
  } finally { await page.keyboard.up(key); }
}

export async function interact(page: Page, station: MarketStation, title: string) {
  const { x, z } = marketDefinition.positions[station];
  await walk(page, 'x', 0);
  await walk(page, 'z', z + (station === 'rack' || station === 'faucet' ? -.85 : .95));
  await walk(page, 'x', x);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}
