import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

test('opens the journal by touch and keeps an illustrated sighting through a view switch', async ({ page }) => {
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true }));
  }, defaultAppearance);
  await page.goto('/#/free-roam');

  const world = page.getByRole('region', { name: 'Free Roam world' });
  await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  const journal = page.locator('summary[aria-label="Field Journal"]');
  const topics = page.getByRole('group', { name: 'Journal topics' });
  await expect(topics).toBeHidden();
  await journal.tap();
  await expect(topics.getByRole('button')).toHaveCount(4);
  const finds = topics.getByRole('button', { name: 'Finds', exact: true });
  await finds.tap();
  await expect(page.getByText('0 of 32 finds collected')).toBeVisible();
  await finds.press('Escape');
  await expect(topics).toBeHidden();
  await expect(journal).toBeFocused();

  const left = page.getByRole('button', { name: 'Move left' });
  await expect(left).toBeInViewport({ ratio: 1 });
  const box = await left.boundingBox();
  if (!box) throw new Error('Movement control is outside the viewport.');
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
  });
  try {
    await expect.poll(async () => Number(await world.getAttribute('data-player-x')), { timeout: 14_000 }).toBeLessThan(-21);
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  }

  await journal.tap();
  await topics.getByRole('button', { name: 'Creatures', exact: true }).tap();
  const creatures = page.getByRole('region', { name: 'Journal creatures' });
  await expect(creatures).toContainText('Salt skitter');
  await expect(creatures).toBeInViewport({ ratio: 1 });
  const picture = creatures.locator('img').first();
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Move left' })).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: '2.5D', exact: true }).tap();
  await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 22_000 });
  await journal.tap();
  await topics.getByRole('button', { name: 'Creatures', exact: true }).tap();
  await expect(creatures).toContainText('Salt skitter');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
