import { expect, test, type Page } from '@playwright/test';

const districtWorld = (page: Page) => page.getByRole('region', { name: 'Free Roam world' });
const workboard = (page: Page) => page.locator('[data-district-stage]');
const ready = (page: Page) => expect(districtWorld(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });

test('opens each isolated district from Development tools with a default Mukaeb', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByText('Windscar Districts', { exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Windscar districts' });
  await expect(menu.getByRole('link')).toHaveCount(8);
  const links = ['court', 'canyon', 'ridge', 'northwatch', 'east', 'flats', 'spring'];
  const postedRoutes = await menu.getByRole('link').evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href')));
  for (const id of links) {
    expect(postedRoutes).toContain(`#/free-roam/district/${id}`);
    await page.goto(`/#/free-roam/district/${id}`);
    await ready(page);
    await expect(districtWorld(page)).toHaveAttribute('data-district', id);
    await expect(page.getByLabel('Salt freight')).toHaveCount(0);
    if (process.env.MUKAEB_DISTRICT_CAPTURES === '1') await page.screenshot({ path: testInfo.outputPath(`${id}-arrival.png`) });
  }
});

test('uses the real Court approach and keeps its order and pin through view changes', async ({ page }) => {
  await page.goto('/#/free-roam/district/court');
  await ready(page);
  const interact = page.getByRole('button', { name: /Hala’s cloth orders/ });
  await page.keyboard.down('KeyW');
  try { await expect(interact).toBeEnabled({ timeout: 4_000 }); }
  finally { await page.keyboard.up('KeyW'); }
  await page.keyboard.press('KeyE');
  await page.getByRole('button', { name: 'Take the order' }).click();
  await expect(workboard(page)).toHaveAttribute('data-district-stage', 'cloth');
  await page.getByText('District workboard', { exact: true }).click();
  await page.getByRole('button', { name: 'Show work pin' }).click();
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(page);
  await expect(workboard(page)).toHaveAttribute('data-district-stage', 'cloth');
  await expect(page.getByRole('button', { name: 'Hide work pin' })).toBeVisible();
  await expect(workboard(page)).toContainText('Follow the pale stones beside the pool on the ground');
  await page.getByRole('button', { name: 'Restart district' }).click();
  await expect(workboard(page)).toHaveAttribute('data-district-stage', 'order');
});

test('opens the West Spring lower oasis and retains the arrival through a view switch', async ({ page }) => {
  await page.goto('/#/free-roam/district/spring?arrival=oasis');
  await ready(page);
  const world = districtWorld(page);
  await expect(world).toHaveAttribute('data-district', 'spring');
  await expect(world).toHaveAttribute('data-ride', 'foot');
  await expect(world).toHaveAttribute('data-player-x', '-105.85');
  await expect(world).toHaveAttribute('data-player-z', '94.45');
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await ready(page);
  await expect(world).toHaveAttribute('data-player-x', '-105.85');
  await page.getByText('Playtest setup', { exact: true }).click();
  await page.getByLabel('Arrival').selectOption('yard');
  await ready(page);
  await expect(world).toHaveAttribute('data-player-x', '-128.00');
  await expect(world).toHaveAttribute('data-player-z', '111.00');
});

test('accepts a joined Practice order, recovers after an outage, and resumes after reload', async ({ page }) => {
  test.skip(process.env.MUKAEB_PRACTICE_READY !== '1', 'Requires an isolated same-origin Practice backend.');
  await page.goto('/#/free-roam/district');
  await ready(page);
  await page.getByLabel('Salt freight', { exact: true }).click();
  const ledger = page.getByRole('region', { name: 'Practice salt freight' });
  const accept = ledger.getByRole('button', { name: 'Accept salt shipment' });
  await expect(accept).toBeDisabled();
  await page.keyboard.down('KeyW');
  try { await expect(accept).toBeEnabled({ timeout: 5_000 }); }
  finally { await page.keyboard.up('KeyW'); }
  await accept.click();
  await expect(ledger).toHaveAttribute('data-freight-stage', 'accepted');
  const id = await ledger.getAttribute('data-freight-id');
  try {
    await page.route('**/api/market', (route) => route.abort('failed'), { times: 1 });
    await ledger.getByRole('button', { name: 'Refresh ledger' }).click();
    await expect(ledger.getByRole('alert')).toBeVisible();
    await expect(ledger).toHaveAttribute('data-freight-id', id!);
    await ledger.getByRole('button', { name: 'Check shipment again' }).click();
    await expect(ledger.getByRole('alert')).toHaveCount(0);
    await expect(ledger).toHaveAttribute('data-freight-stage', 'accepted');
    await page.reload();
    await ready(page);
    await page.getByLabel('Salt freight', { exact: true }).click();
    await expect(ledger).toHaveAttribute('data-freight-id', id!);
    await expect(ledger).toHaveAttribute('data-freight-stage', 'accepted');
  } finally {
    await ledger.getByRole('button', { name: 'Cancel shipment' }).click();
    await expect(ledger).toHaveAttribute('data-freight-stage', 'cancelled');
  }
});

test.describe('phone district work', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('changes the prototype and starting condition at 390 px', async ({ page }) => {
    await page.goto('/#/free-roam/district/court');
    await ready(page);
    await page.getByText('Playtest setup', { exact: true }).tap();
    await page.getByLabel('District variant').selectOption('1');
    await ready(page);
    await expect(workboard(page)).toHaveAttribute('data-district-stage', 'read');
    await page.getByText('Playtest setup', { exact: true }).tap();
    await page.getByLabel('Starting conditions').selectOption('changed');
    await ready(page);
    await expect(districtWorld(page)).toHaveAttribute('data-district', 'court');
    await expect(page.getByRole('group', { name: 'Movement controls' })).toBeVisible();
  });
});
