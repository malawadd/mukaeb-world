import { expect, test } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';
import { walkWestSpring } from './westSpringWalk';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;

test('lands the amber approach, recovers a bad cable capture, then signs Suhail’s freight receipt', async ({ page }) => {
  test.setTimeout(260_000);
  await page.addInitScript(key => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: 'wicker-gorge', marks: 105,
      progress: { 'glass-loom': 'done', 'wicker-gorge': 'gorge' },
      flags: { loomAccepted: true, loomCleared: true, loomResolved: true, loomPaired: true, gorgeAccepted: true },
      gorgeCheckpoint: { phase: 'return', surveyed: true, route: 'saddle', rider: 'secured', record: true, drops: 0, outcome: null } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const gorge = page.getByRole('region', { name: 'Wicker Gorge world' });
  const switchTo = async (view: '2.5D' | '3D') => {
    await page.getByRole('button', { name: view, exact: true }).click();
    await expect(gorge).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  };
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  await spring.getByRole('button', { name: /Enter Wicker Gorge/ }).click();
  await expect(gorge).toHaveAttribute('data-location', 'notch');
  await switchTo('2.5D');
  await gorge.getByRole('button', { name: /Set amber flag/ }).click();
  await expect(gorge).toHaveAttribute('data-return-line', 'catch');
  await page.keyboard.down('KeyC');
  try {
    await page.keyboard.press('KeyF');
    await expect(gorge).toHaveAttribute('data-ride', 'flight');
    await page.waitForFunction(() => {
      const world = document.querySelector<HTMLElement>('[aria-label="Wicker Gorge world"]');
      if (!world || Number(world.dataset.playerY) > 19.2) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      return true;
    }, null, { timeout: 18_000 });
    await expect(gorge).toHaveAttribute('data-location', 'recovery', { timeout: 20_000 });
    await expect(gorge).toHaveAttribute('data-drops', '0');
  } finally {
    await page.keyboard.up('KeyC');
    await page.keyboard.up('Space');
  }
  const walk = (axis: 'x' | 'z', to: number) => walkWestSpring(page, gorge, axis, to);
  await walk('z', -18.6);
  await walk('x', -15.25);
  await gorge.getByRole('button', { name: /Set Azra in the cable cradle/ }).click();
  await gorge.getByRole('button', { name: /Clip the survey record/ }).click();
  await expect(gorge).toHaveAttribute('data-rig-cargo', 'both');
  await walk('z', -15.25);
  await gorge.getByRole('button', { name: /Release the cable cradle/ }).click();
  await expect(gorge).toHaveAttribute('data-rig', 'rewind', { timeout: 20_000 });
  await expect(gorge).toHaveAttribute('data-rig-cargo', 'both');
  await expect(gorge).toHaveAttribute('data-rig', 'dock', { timeout: 10_000 });
  await gorge.getByRole('button', { name: /Ask Ramin/ }).click();
  await expect(gorge.getByRole('status')).toHaveText(/Ramin opened the catch net/);
  await gorge.getByRole('button', { name: /Release the cable cradle/ }).click();
  await gorge.getByRole('button', { name: /Apply the cable brake/ }).click();
  await expect(gorge).toHaveAttribute('data-rig-braked', 'true');
  await switchTo('3D');
  await expect(gorge).toHaveAttribute('data-rig-proved', 'true', { timeout: 26_000 });
  await expect(gorge).toHaveAttribute('data-rider-received', 'true');
  await expect(gorge).toHaveAttribute('data-rig-cargo', '');
  await page.reload();
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  await spring.getByRole('button', { name: /Enter Wicker Gorge/ }).click();
  await switchTo('2.5D');
  await expect(gorge).toHaveAttribute('data-location', 'depot');
  await gorge.getByRole('button', { name: /Hand Azra over/ }).click();
  await expect(gorge).toHaveAttribute('data-cleared', 'true');
  await gorge.getByRole('button', { name: /Return to West Spring/ }).click();
  await expect(spring).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  await walkWestSpring(page, spring, 'x', 77.87);
  await walkWestSpring(page, spring, 'z', 14.8);
  await spring.getByRole('button', { name: /Talk to Suhail/ }).click();
  await page.getByRole('button', { name: 'Open the cable freight service' }).click();
  await expect(spring).toHaveAttribute('data-marks', '140');
});
