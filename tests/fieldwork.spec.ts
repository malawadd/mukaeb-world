import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

const world = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });

async function open(page: Page) {
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true }));
  }, { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender' });
  await page.goto('/#/free-roam');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 21_000 });
}

async function switchTo(page: Page, label: '3D Beta' | '2.5D') {
  const button = page.getByRole('button', { name: label, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
}

async function move(page: Page, key: string, axis: 'x' | 'z', destination: number) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ axis, destination, key }) => {
      const raw = document.querySelector('[data-player-x]')?.getAttribute('data-player-' + axis);
      if (raw == null) return false;
      return key === 'KeyA' || key === 'KeyW' ? Number(raw) <= destination : Number(raw) >= destination;
    }, { axis, destination, key }, { timeout: 17_000 });
  } finally { await page.keyboard.up(key); }
}

test('uses keyboard and touch-style spell selection and carries Focus across views', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Digit3');
  await expect(world(page)).toHaveAttribute('data-spell', 'clay-orb');
  await page.keyboard.press('KeyK');
  await expect(world(page)).toHaveAttribute('data-casting', 'clay-orb');
  await expect(world(page)).toHaveAttribute('data-focus', '6');
  await switchTo(page, '2.5D');
  await expect(world(page)).toHaveAttribute('data-spell', 'clay-orb');
  await expect(world(page)).toHaveAttribute('data-focus', '6');
  await page.getByRole('button', { name: 'Cast Clay Orb' }).waitFor();
  await page.getByLabel('Choose spell, Clay Orb selected').click();
  await page.getByRole('button', { name: /Frost Shard/ }).click();
  await expect(world(page)).toHaveAttribute('data-spell', 'frost-shard');
  const cast = page.getByRole('button', { name: 'Cast Frost Shard' });
  await expect(cast).toBeEnabled();
  await cast.click();
  await expect(world(page)).toHaveAttribute('data-casting', 'frost-shard');
  await switchTo(page, '3D Beta');
  await expect(world(page)).toHaveAttribute('data-spell', 'frost-shard');
});

test('collects a roadside find and resets visit progress from the guide', async ({ page }) => {
  await open(page);
  await move(page, 'KeyA', 'x', -31);
  await move(page, 'KeyS', 'z', 19.2);
  await page.getByRole('button', { name: /Collect Scored Practice Tile/ }).click();
  await expect(world(page)).toHaveAttribute('data-field-finds', '1');
  await switchTo(page, '2.5D');
  await expect(world(page)).toHaveAttribute('data-field-finds', '1');
  await page.getByText('Controls & landmarks', { exact: true }).click();
  await page.getByRole('button', { name: 'Reset basin' }).click();
  await expect(world(page)).toHaveAttribute('data-field-finds', '0');
});

test.describe('phone spell controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('opens all six spell choices without covering the movement buttons', async ({ page }) => {
    await open(page);
    await page.getByLabel('Choose spell, Ember Bolt selected').tap();
    const picker = page.getByRole('group', { name: 'Choose battle magic' });
    await expect(picker.getByRole('button')).toHaveCount(6);
    await expect(picker.getByRole('button', { name: /Sunthread Beam/ })).toBeInViewport();
    await picker.getByRole('button', { name: /Sunthread Beam/ }).tap();
    await expect(picker).toBeHidden();
    await expect(page.getByRole('button', { name: 'Move left' })).toBeInViewport();
    await page.getByRole('button', { name: 'Cast Sunthread Beam' }).tap();
    await expect(world(page)).toHaveAttribute('data-casting', 'sunthread-beam');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
