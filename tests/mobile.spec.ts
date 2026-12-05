import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstVisit } from './helpers/origin-flow';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function holdDirections(page: Page, buttons: Locator[], until: () => Promise<void>) {
  const touchPoints = await Promise.all(buttons.map(async (button, id) => {
    await expect(button).toBeInViewport({ ratio: 1 });
    const bounds = await button.boundingBox();
    if (!bounds) throw new Error('Direction button has no touch target');
    return { id, x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  }));
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  try { await until(); }
  finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }
}

function fitsPhone(page: Page) {
  return page.evaluate(() => window.innerWidth === 390 && document.documentElement.scrollWidth === 390);
}

test('creates a character and holds the touch D-pad in both playground views', async ({ page }) => {
  await page.goto('/');
  const create = page.getByRole('link', { name: 'Create Mukaeb' });
  await expect(page.getByRole('heading', { name: 'Mukaeb World', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(create).toBeInViewport({ ratio: 1 });
  expect(await fitsPhone(page)).toBe(true);
  await create.tap();

  const preview = page.getByRole('region', { name: 'Character preview' });
  await expect(preview).toHaveAttribute('data-preview-status', 'ready', { timeout: 18_000 });
  const lavender = page.getByRole('button', { name: 'Lavender', exact: true });
  await lavender.tap();
  await expect(lavender).toHaveAttribute('aria-pressed', 'true');
  expect(await fitsPhone(page)).toBe(true);
  await page.getByRole('button', { name: 'Save appearance' }).tap();
  await finishFirstVisit(page, true);
  await page.getByRole('link', { name: 'Playground' }).tap();

  const courtyard = page.getByRole('region', { name: 'Saltglass Gate courtyard' });
  const overhead = page.getByRole('button', { name: '2.5D', exact: true });
  const perspective = page.getByRole('button', { name: '3D Beta', exact: true });
  const move = (direction: string) => page.getByRole('button', { name: `Move ${direction}`, exact: true });
  const interact = page.getByRole('button', { name: 'Interact', exact: true });
  const keeper = page.getByRole('button', { name: 'Talk to the keeper' });
  const close = page.getByRole('button', { name: 'Close dialogue' });

  await expect(courtyard).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(overhead).toHaveAttribute('aria-pressed', 'true');
  await expect(interact).toBeInViewport({ ratio: 1 });
  await expect(interact).toBeDisabled();
  await holdDirections(page, [move('up'), move('left')], () => expect(keeper).toBeEnabled({ timeout: 12_000 }));
  await keeper.tap();
  await expect(page.getByText('Saltglass keeper', { exact: true })).toBeVisible();

  await perspective.tap();
  await expect(perspective).toHaveAttribute('aria-pressed', 'true');
  await expect(courtyard).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(courtyard.locator('canvas')).toHaveCount(1);
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(keeper).toBeEnabled();
  await holdDirections(page, [move('down')], () => expect(interact).toBeDisabled({ timeout: 12_000 }));

  await overhead.tap();
  await expect(overhead).toHaveAttribute('aria-pressed', 'true');
  await expect(courtyard).toHaveAttribute('data-graphics', 'ready', { timeout: 18_000 });
  await expect(page.getByText('Find the sun cube on the sandstone pedestal.', { exact: true })).toBeVisible();
  await expect(interact).toBeInViewport({ ratio: 1 });
  expect(await fitsPhone(page)).toBe(true);
});
