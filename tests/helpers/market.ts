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
    mover.removeAttribute('data-walk-arrived');
    const stop = new MutationObserver(() => {
      const point = Number(mover.dataset[coordinate]);
      if (increasing ? point < limit : point > limit) return;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      mover.setAttribute('data-walk-arrived', '');
      stop.disconnect();
    });
    stop.observe(mover, { attributes: true, attributeFilter: [`data-market-${axis}`] });
    window.setTimeout(() => stop.disconnect(), 25_000);
  }, { axis, coordinate, limit, increasing, key });
  await page.keyboard.down(key);
  try {
    await expect(actor(page)).toHaveAttribute('data-walk-arrived', '', { timeout: 25_000 });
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
