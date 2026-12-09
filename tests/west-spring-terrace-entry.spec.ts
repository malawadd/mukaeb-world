import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';
import { walkWestSpring } from './westSpringWalk';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const world = (page: Page) => page.getByRole('region', { name: 'West Spring world' });
const ready = (scene: Locator) => expect(scene).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
async function overhead(page: Page) {
  await ready(world(page));
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(world(page));
}

test('labels the route around the terrace post before a fresh player enters Undertow', async ({ page }) => {
  test.setTimeout(140_000);
  await page.goto('/#/west-spring');
  await overhead(page);
  const spring = world(page);
  const walk = (axis: 'x' | 'z', target: number) => walkWestSpring(page, spring, axis, target);
  await walk('x', -3.45);
  await walk('z', 70.4);
  await spring.getByRole('button', { name: /Talk to Hafsa/ }).click();
  await page.getByRole('button', { name: 'Join the Undertow expedition' }).click();
  await walk('x', 3.62);
  await walk('z', 67.12);
  await expect(spring.getByText(/South around the stone post/)).toBeVisible();
  await walk('z', 69.25);
  await expect(spring.getByText(/Open gap beside the teal runner/)).toBeVisible();
  await walk('x', 7.35);
  await expect(spring.getByText(/Teal runner to the vault door/)).toBeVisible();
  await walk('z', 67.34);
  await spring.getByRole('button', { name: /Enter Undertow Vault/ }).click();
  await ready(page.getByRole('region', { name: 'Undertow Vault world' }));
});

test('takes the open lane back to Zahra and tracks Rima after the manifest is signed', async ({ page }) => {
  test.setTimeout(160_000);
  await page.addInitScript(key => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: 'manifest', progress: { manifest: 'priority' },
      flags: { firstWelcome: true, houseClaim: true, buyerClaim: true }, marks: 0 }));
  }, profile);
  await page.goto('/#/west-spring');
  await overhead(page);
  const spring = world(page);
  const walk = (axis: 'x' | 'z', target: number) => walkWestSpring(page, spring, axis, target);
  await walk('z', 69.25);
  await walk('x', 5.45);
  await walk('z', 66.52);
  await expect(spring.getByText(/Open lane beside the terrace posts/)).toBeVisible();
  await walk('z', 69.25);
  await expect(spring.getByText(/Across the open terrace lane/)).toBeVisible();
  await walk('x', -4.7);
  await walk('z', 66.5);
  await spring.getByRole('button', { name: /Talk to Zahra/ }).click();
  await page.getByRole('button', { name: 'Protect the household allotment' }).click();
  await walk('z', 69.25);
  await walk('x', 2.25);
  await spring.getByRole('button', { name: /Talk to Sana/ }).click();
  await page.getByRole('button', { name: 'Sign the household manifest' }).click();
  await expect(spring).toHaveAttribute('data-quest', 'intake');
  await expect(spring.getByText(/The Weight of Water/, { exact: true })).toBeVisible();
});

test('keeps the exact Lantern receipt after the freight handoff and a reload', async ({ page }) => {
  const cargo = { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 84 };
  await page.addInitScript(({ key, cargo }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: 'lantern-spur', progress: { 'lantern-spur': 'delivery' }, marks: 52,
      flags: { orchardResolved: true, lanternAccepted: true, lanternCleared: true }, lanternCheckpoint: { room: 'matron', cleared: 3, dry: false, cargo } }));
  }, { key: profile, cargo });
  await page.goto('/#/west-spring');
  const spring = world(page);
  await ready(spring);
  await spring.getByRole('button', { name: /Talk to Hadi/ }).click();
  await expect(page.getByText(/delivery of 80% or better brings Razan a spare mirror face/)).toBeVisible();
  await page.getByRole('button', { name: 'Issue the freight to the track crew' }).click();
  await expect(spring).toHaveAttribute('data-quest', 'glass-loom');
  await expect(spring).toHaveAttribute('data-marks', '75');
  const received = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').lanternCheckpoint?.cargo, profile);
  await expect.poll(received).toEqual(cargo);
  await page.reload();
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'glass-loom');
  await expect.poll(received).toEqual(cargo);
});
