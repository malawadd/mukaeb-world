import { expect, test, type Page } from '@playwright/test';

const room = (page: Page) => page.getByRole('region', { name: 'West Spring world' });
const readiness = (page: Page) => expect(room(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 24_000 });
const key = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;

async function walk(page: Page, axis: keyof typeof key, target: number) {
  const attribute = `data-player-${axis}`;
  const current = Number(await room(page).getAttribute(attribute));
  if (Math.abs(target - current) < .30) return;
  const direction = Math.sign(target - current), code = key[axis][direction === 1 ? 1 : 0];
  await page.keyboard.down(code);
  try {
    await page.waitForFunction(({ attribute, target, direction, code }) => {
      const actual = document.querySelector('[aria-label="West Spring world"]')?.getAttribute(attribute);
      if (actual == null || direction * (target - Number(actual)) >= .27) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      return true;
    }, { attribute, target, direction, code }, { timeout: 13_000 });
  } finally { await page.keyboard.up(code); }
}

async function interact(page: Page, title: string, option: string) {
  await expect(page.getByRole('button', { name: new RegExp(title) })).toBeEnabled();
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: option, exact: true }).click();
}

test('signs a real caravan order across both cameras and resumes its checkpoint', async ({ page }) => {
  const exceptions: string[] = [];
  page.on('pageerror', error => exceptions.push(error.message));
  await page.goto('/#/west-spring');
  await readiness(page);
  await walk(page, 'z', 68.4);
  await interact(page, 'Talk to Sana', 'Take the manifest job');
  await expect(room(page)).toHaveAttribute('data-quest-stage', 'orders');
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await readiness(page);
  await walk(page, 'z', 66.1);
  await walk(page, 'x', -5.15);
  await interact(page, 'Talk to Zahra', 'Read both claims');

  await walk(page, 'x', 0);
  await walk(page, 'z', 43.05);
  await walk(page, 'x', -14.6);
  await interact(page, 'Households’ petition', 'Record the household claim');
  await walk(page, 'x', 0);
  await walk(page, 'z', 53.0);
  await walk(page, 'x', 14.5);
  await walk(page, 'z', 45.85);
  await walk(page, 'x', 17.3);
  await interact(page, 'Caravan contract', 'Record the buyer’s terms');
  await walk(page, 'x', 14.45);
  await walk(page, 'z', 69.1);
  await walk(page, 'x', 19.4);
  await interact(page, 'Talk to Kamal', 'Confirm both claims with Kamal');

  await walk(page, 'x', -5.1);
  await walk(page, 'z', 66.1);
  await interact(page, 'Talk to Zahra', 'Protect the household allotment');
  await expect(room(page)).toHaveAttribute('data-quest-cargo', 'household-slate');
  await page.reload();
  await readiness(page);
  await expect(room(page)).toHaveAttribute('data-quest-cargo', 'household-slate');
  await walk(page, 'z', 68.4);
  await interact(page, 'Talk to Sana', 'Sign the household manifest');
  await expect(room(page)).toHaveAttribute('data-quest-stage', 'done');
  await expect(room(page)).toHaveAttribute('data-marks', '2');
  await page.getByText('Quest journal · 1/16', { exact: true }).click();
  const journal = page.getByRole('region', { name: 'West Spring quest journal' });
  await expect(journal.getByRole('region', { name: 'Expeditions' })).toContainText('Below the Water Line');
  await expect(journal.getByRole('region', { name: 'Town orders' })).toContainText('The Weight of Water');
  expect(exceptions).toEqual([]);
});
