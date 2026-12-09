import { expect, test } from '@playwright/test';

test('a production title exposes only Play Game and guards direct development routes', async ({ page }) => {
  const dev = await page.request.get('/@vite/client');
  test.skip(dev.headers()['content-type']?.includes('javascript'), 'Point MUKAEB_TEST_ORIGIN at a production preview to exercise this test.');

  const play = page.getByRole('link', { name: 'Play Game', exact: true });
  for (const hash of ['', 'create', 'playground', 'free-roam', 'animations', 'animations/creatures', 'animations/vfx',
    'animations/combat',
    'integration-lab', 'seal-preview', 'origin', 'origin/replay', 'origin-preview', 'childhood', 'tutorial/sword', 'tutorial/magic',
    'trailer/origin', 'trailer/sword', 'trailer/magic', 'trailer/world']) {
    await page.goto(`/#/${hash}`);
    await expect(page.getByRole('heading', { name: 'Mukaeb World', exact: true })).toBeVisible();
    await expect(play).toBeVisible();
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
  }
  await play.click();
  await expect(page).toHaveURL(/#\/story$/);
  await expect(page.getByRole('heading', { name: 'Story Mode', exact: true })).toBeVisible();
});
