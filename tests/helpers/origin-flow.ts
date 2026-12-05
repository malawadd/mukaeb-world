import { expect, type Locator, type Page } from '@playwright/test';

export const opening = (page: Page) => page.locator('[data-origin-status]');
export const courtyard = (page: Page) => page.getByRole('region', { name: 'First steps courtyard' });

export function pressButton(button: Locator, touch = false) {
  return touch ? button.tap() : button.click();
}

async function walk(page: Page, key: string, arrived: () => Promise<void>) {
  await page.keyboard.down(key);
  try { await arrived(); }
  finally { await page.keyboard.up(key); }
}

async function walkTo(page: Page, axis: 'x' | 'z', target: number, touch: boolean) {
  const attribute = `data-player-${axis}`;
  const position = Number(await courtyard(page).getAttribute(attribute));
  if (Math.abs(target - position) <= .08) return;
  const sign = Math.sign(target - position);
  const directions = { x: ['Left', 'Right'], z: ['Up', 'Down'] };
  const direction = directions[axis][sign > 0 ? 1 : 0];
  const arrived = async () => {
    await page.waitForFunction(({ attribute, sign, target }) => {
      const current = document.querySelector(`[${attribute}]`)?.getAttribute(attribute);
      return current !== null && current !== undefined && sign * (Number(current) - target) >= 0;
    }, { attribute, sign, target }, { timeout: 14_000 });
  };
  if (!touch) { await walk(page, `Arrow${direction}`, arrived); return; }

  const button = courtyard(page).getByRole('button', { name: `Move ${direction.toLowerCase()}`, exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = await button.boundingBox();
  if (!box) throw new Error('The courtyard movement button has no touch target.');
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  try { await arrived(); }
  finally {
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  }
}

export async function skipOpening(page: Page, touch = false) {
  const skip = page.getByRole('button', { name: /^(Skip opening|Continue to childhood)$/i });
  await expect(skip).toBeEnabled({ timeout: 18_000 });
  await pressButton(skip, touch);
  await expect(page.getByRole('heading', { name: 'A few years later' })).toBeVisible();
}

export async function lightCourtyardLantern(page: Page, touch = false) {
  const read = page.getByRole('button', { name: 'Read the courtyard scene' });
  await expect(courtyard(page)).toHaveAttribute('data-childhood-status', /^(ready|unavailable)$/, { timeout: 18_000 });
  if (await read.isVisible()) {
    await pressButton(read, touch);
    return;
  }

  const pickup = page.getByRole('button', { name: 'Pick up lantern' });
  const light = page.getByRole('button', { name: 'Light the lantern' });
  await walkTo(page, 'x', 1.25, touch);
  await walkTo(page, 'z', 3.06, touch);
  await expect(pickup).toBeEnabled();
  await pressButton(pickup, touch);
  await walkTo(page, 'z', 2.92, touch);
  await walkTo(page, 'x', 2.66, touch);
  await walkTo(page, 'z', 6.5, touch);
  await expect(light).toBeEnabled();
  await pressButton(light, touch);
}

export async function finishFirstVisit(page: Page, touch = false) {
  await skipOpening(page, touch);
  await lightCourtyardLantern(page, touch);
  await pressButton(page.getByRole('button', { name: 'Continue to menu' }), touch);
  await expect(page.getByRole('heading', { name: 'Mukaeb World', exact: true })).toBeVisible();
}
