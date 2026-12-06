import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';

test.skip(process.env.MUKAEB_TEST_LAB !== '1', 'Start the fixture Lab to run these tests.');
test.use({ viewport: { width: 1000, height: 700 } });

const appearance = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender' };
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const annex = (page: Page) => page.getByRole('region', { name: 'Integration Lab annex' });

test('does not serve the signing source or operation journal through Vite', async ({ request }) => {
  for (const path of ['/.env.local', '/.integration-lab/operations.sqlite', '/server/integrations/signing/sepolia.ts']) {
    const response = await request.get(path);
    expect([403, 404]).toContain(response.status());
  }
});

async function enter(page: Page) {
  await page.addInitScript((saved) => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(saved)), appearance);
  await page.goto('/');
  await page.getByRole('link', { name: 'Integration Lab', exact: true }).click();
  await expect(annex(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
}

async function walk(page: Page, axis: 'x' | 'z', target: number) {
  const coordinate = axis === 'x' ? 'labX' : 'labZ';
  const actor = page.locator('[data-lab-x]');
  const position = await actor.evaluate((node, field) => Number((node as HTMLElement).dataset[field]), coordinate);
  if (Math.abs(position - target) < .16) return;
  const forward = position < target;
  const key = axis === 'x' ? (forward ? 'KeyD' : 'KeyA') : (forward ? 'KeyS' : 'KeyW');
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ field, limit, increasing }) => {
      const avatar = document.querySelector<HTMLElement>('[data-lab-x]');
      const point = Number(avatar?.dataset[field]);
      return increasing ? point >= limit : point <= limit;
    }, { field: coordinate, limit: target, increasing: forward }, { timeout: 20_000 });
  }
  finally { await page.keyboard.up(key); }
}

async function interact(page: Page, name: string) {
  await expect(button(page, `Talk to ${name}`)).toBeEnabled();
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

async function chooseView(page: Page, name: '2.5D' | '3D Beta') {
  await button(page, name).click();
  await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
  await expect(annex(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
  await expect(annex(page).locator('canvas')).toHaveCount(1);
}

const close = (page: Page) => button(page, 'Close').click();

test('keeps station advice open in both views', async ({ page }) => {
  const line = 'Watch the wind before you cross the flats. Check the well for a marker.';
  await page.route('**/api/integrations/operations', (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.continue();
    const operation = request.postDataJSON();
    return route.fulfill({ json: { ...operation, status: 'ready', message: line, data: { source: 'authored' }, receipts: [] } });
  });
  await enter(page);
  await walk(page, 'z', -1.15);
  await interact(page, 'Salt Tile Broker');
  await button(page, 'Ask for advice').click();
  await expect(page.getByText(line, { exact: true })).toBeVisible();
  await chooseView(page, '3D Beta');
  await expect(page.getByText(line, { exact: true })).toBeVisible();
  await chooseView(page, '2.5D');
  await expect(page.getByText(line, { exact: true })).toBeVisible();
});

for (const startView of ['2.5D', '3D Beta'] as const) {
  test(`walks to all five fixture NPCs starting in ${startView}`, async ({ page }) => {
    await enter(page);
    const otherView = startView === '2.5D' ? '3D Beta' : '2.5D';
    await chooseView(page, startView);
    const sent: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/integrations/operations')) {
        sent.push(JSON.parse(request.postData() ?? '{}').action ?? 'unknown');
      }
    });

    await walk(page, 'z', -1.15);
    await interact(page, 'Salt Tile Broker');
    await button(page, '2').click();
    await button(page, 'Get quote').click();
    await expect(page.getByText('Fixture quote for exchanging salt tiles for sun tiles.')).toBeVisible();
    await expect(button(page, 'Trade tiles')).toBeDisabled();
    await chooseView(page, otherView);
    await expect(page.getByRole('heading', { name: 'Salt Tile Broker' })).toBeVisible();
    await expect(button(page, '2')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Fixture quote for exchanging salt tiles for sun tiles.')).toBeVisible();
    expect(sent.filter((action) => action === 'quote')).toHaveLength(1);
    await chooseView(page, startView);
    await button(page, '3').click();
    await button(page, 'Get quote').click();
    if (startView === '2.5D') {
      const swapIds: string[] = [];
      await page.route('**/api/integrations/operations', async (route) => {
        const operation = route.request().postDataJSON() as { id: string; action: string };
        if (operation.action !== 'swap') return route.continue();
        swapIds.push(operation.id);
        if (swapIds.length === 1) return route.abort('failed');
        return route.continue();
      });
      await button(page, 'Trade tiles').click();
      await expect(page.locator('[data-operation-status="pending"]')).toBeVisible();
      await button(page, 'Reconcile operation').click();
      await expect(page.getByText('The broker exchanged the fixture tiles.')).toBeVisible();
      expect(swapIds).toHaveLength(2);
      expect(new Set(swapIds).size).toBe(1);
    } else await button(page, 'Trade tiles').click();
    await expect(page.getByText('The broker exchanged the fixture tiles.')).toBeVisible();
    await close(page);

    await walk(page, 'x', 4);
    await interact(page, 'Survey Courier');
    await button(page, 'Accept delivery job').click();
    await expect(page.getByText('The courier fee is in simulated escrow.')).toBeVisible();
    await button(page, 'Deliver survey').click();
    await expect(page.getByText('The survey is missing a route seal. Escrow remains locked.')).toBeVisible();
    await button(page, 'Walk the route').click();
    await walk(page, 'x', 7.1);
    await walk(page, 'z', 3.5);
    await expect(button(page, 'Collect ridge seal')).toBeEnabled();
    await page.keyboard.press('KeyE');
    await expect(page.getByText('Collect both route seals · 1/2')).toBeVisible();
    await walk(page, 'z', 5.35);
    await walk(page, 'x', 1.65);
    await expect(button(page, 'Collect well seal')).toBeEnabled();
    await page.keyboard.press('KeyE');
    await expect(page.getByText('Collect both route seals · 2/2')).toBeVisible();
    await walk(page, 'x', 4);
    await walk(page, 'z', -1.15);
    await interact(page, 'Survey Courier');
    await button(page, 'Deliver survey').click();
    await expect(page.getByText('Both seals match. The fixture escrow released the courier fee.')).toBeVisible();
    await close(page);

    await walk(page, 'x', 8);
    await interact(page, 'Vault Steward');
    await button(page, 'Test requester seal').click();
    await expect(page.getByText('The requester cannot authorize its own vault execution.')).toBeVisible();
    await expect(button(page, 'Open vault')).toBeDisabled();
    await button(page, 'Reviewer').click();
    await button(page, 'Approve as reviewer').click();
    await button(page, 'Executor').click();
    await button(page, 'Open vault').click();
    await expect(page.getByText('The reviewer approved and the executor opened the vault.')).toBeVisible();
    await close(page);

    await walk(page, 'x', -4);
    await interact(page, 'Dustline Quartermaster');
    await button(page, 'Ask for advice').click();
    await expect(page.getByText(/^(Authored dialogue|Codex CLI)$/)).toBeVisible({ timeout: 40_000 });
    await button(page, '4').click();
    await button(page, '24').click();
    await button(page, 'Assess survey').click();
    await expect(page.getByText('Defer the survey and avoid a loss.')).toBeVisible();
    await expect(button(page, 'Buy survey')).toBeDisabled();
    await button(page, '16').click();
    await button(page, 'Assess survey').click();
    await button(page, 'Buy survey').click();
    await expect(page.getByText('The simulated survey payment and supply expense are recorded.')).toBeVisible();
    await close(page);

    await walk(page, 'x', -8);
    await interact(page, 'Echo Cartographer');
    await button(page, 'Find contact').click();
    await expect(page.getByText('This contact deals in caravan supplies.')).toBeVisible();
    await button(page, 'Cloud seal').click();
    await button(page, 'Find contact').click();
    await expect(page.getByText('Route note unlocked. Cross the flats while the wind is still.')).toBeVisible();
    await expect(page.getByText('Visit the five stations · 5/5 completed')).toBeVisible();
    await close(page);
    await button(page, 'Developer panel').click();
    await expect(page.getByRole('region', { name: 'Provider status' }).getByRole('listitem')).toHaveCount(5);
  });
}

test.describe('mobile Lab controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('reaches a station by touch and keeps its panel open in 3D', async ({ page }) => {
    await enter(page);
    const up = button(page, 'Move up');
    await expect(up).toBeVisible();
    const point = await up.boundingBox();
    if (!point) throw new Error('No touch movement target');
    const touch = await page.context().newCDPSession(page);
    const talk = button(page, 'Talk to Salt Tile Broker');
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x + point.width / 2, y: point.y + point.height / 2 }] });
    try { await expect(talk).toBeEnabled({ timeout: 16_000 }); }
    finally {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await touch.detach();
    }
    await talk.tap();
    await expect(page.getByRole('heading', { name: 'Salt Tile Broker' })).toBeVisible();
    await button(page, '3D Beta').tap();
    await expect(annex(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
    await expect(page.getByRole('heading', { name: 'Salt Tile Broker' })).toBeVisible();
    await expect(button(page, 'Get quote')).toBeEnabled();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBe(390);
  });
});
