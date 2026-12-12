import { expect, type Page } from '@playwright/test';
import { button, panel } from './guild';

export async function fitStall(page: Page) {
  const workspace = panel(page);
  await button(page, 'Fittings').click();
  await button(page, 'Brass lanterns').click();
  const preview = workspace.getByRole('img', { name: 'Stall preview' });
  await expect(preview).toBeVisible();
  const pixels = () => preview.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const front = await pixels();
  expect(front.length).toBeGreaterThan(15_000);
  await button(page, 'Rotate right').click();
  await expect.poll(async () => (await pixels()) !== front).toBe(true);
  await button(page, 'Porter’s pack').click();
  await expect(workspace.getByRole('img', { name: 'Clerk outfit preview' })).toBeVisible();
  await button(page, 'Full stall').click();
  await expect(preview).toBeVisible();
  await button(page, 'Apply to stall and clerk').click();
  await expect(button(page, 'Apply to stall and clerk')).toBeDisabled();
  await page.screenshot({ path: '.evidence/exchange-growth/fittings.png' });
  await button(page, 'Clerk').click();
  await button(page, 'Fittings').click();
  await expect(workspace.getByRole('button', { name: 'Porter’s pack' })).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Sell').click();
}
