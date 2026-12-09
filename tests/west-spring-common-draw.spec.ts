import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';
import { walkWestSpring as walk } from './westSpringWalk';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
const gameWorld = (page: Page) => page.getByRole('region', { name: 'West Spring world' });
const weirWorld = (page: Page) => page.getByRole('region', { name: 'Charter Weir world' });

async function fixture(page: Page, publicCopy: boolean, accepted = false) {
  await page.addInitScript(({ key, publicCopy, accepted }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: accepted ? 'common-draw' : 'threadglass-archive', marks: 342,
      progress: { 'threadglass-archive': 'done', ...(accepted ? { 'common-draw': 'weir' } : {}) },
      flags: { threadglassAccepted: true, threadglassResolved: true, threadglassCleared: true,
        [publicCopy ? 'threadglassPublic' : 'threadglassMarket']: true, ...(accepted ? { commonDrawAccepted: true } : {}) } }));
  }, { key: profile, publicCopy, accepted });
  await page.goto('/#/west-spring');
}

async function view(page: Page, world: Locator, name: '3D' | '2.5D') {
  await page.getByRole('button', { name, exact: true }).click();
  await ready(world);
}

async function use(page: Page, world: Locator, action: RegExp, key = 'KeyE') {
  await expect(world.getByRole('button', { name: action })).toBeEnabled({ timeout: 8000 });
  await page.keyboard.press(key);
}


test('books the two charter shares, proves the ledge, and returns the physical ledger', async ({ page }) => {
  test.setTimeout(235_000);
  await fixture(page, true);
  const spring = gameWorld(page), room = weirWorld(page);
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'common-draw');
  await view(page, spring, '2.5D');
  await use(page, spring, /Talk to Nadira/);
  await page.getByRole('button', { name: 'Take the charter water order' }).click();
  await walk(page, spring, 'x', 88.58);
  await walk(page, spring, 'z', -10.85);
  await use(page, spring, /Enter Charter Weir/);
  await ready(room);
  await expect(room).toHaveAttribute('data-supply', 'public');
  const x = (to: number) => walk(page, room, 'x', to, true);
  const z = (to: number) => walk(page, room, 'z', to, true);
  const release = () => use(page, room, /Release \d+ measures/, 'KeyJ');

  await x(-6);
  await z(12);
  await release();
  await expect(room).toHaveAttribute('data-faults', '1', { timeout: 14_000 });
  await use(page, room, /Wind the drum/);
  await use(page, room, /Send Asha to the brass splitter/, 'KeyK');
  await expect(room.getByRole('status')).toHaveText(/Asha set.*Cistern/, { timeout: 7000 });
  await release();
  await view(page, room, '3D');
  await expect(room).toHaveAttribute('data-phase', 'shares', { timeout: 14_000 });
  await expect(room).toHaveAttribute('data-cistern', '5');
  await view(page, room, '2.5D');

  await x(0);
  await z(2.3);
  await x(-6);
  await release();
  await expect(room).toHaveAttribute('data-trough', '5', { timeout: 14_000 });
  await use(page, room, /Wind the drum/);
  await use(page, room, /Send Asha to the charter fork/, 'KeyK');
  await expect(room.getByRole('status')).toHaveText(/Asha set.*Growers’ junction/, { timeout: 7000 });
  await use(page, room, /Send Asha to the growers’ junction/, 'KeyK');
  await expect(room.getByRole('status')).toHaveText(/Asha set.*Growers’ beds/, { timeout: 7000 });
  await release();
  await expect(room).toHaveAttribute('data-phase', 'weir', { timeout: 14_000 });
  await expect(room).toHaveAttribute('data-beds', '5');
  await page.reload();
  await ready(spring);
  await view(page, spring, '2.5D');
  await use(page, spring, /Enter Charter Weir/);
  await ready(room);
  await expect(room).toHaveAttribute('data-phase', 'weir');
  await expect(room).toHaveAttribute('data-beds', '5');

  await z(-10.95);
  await use(page, room, /Turn the head gate to Upper ledge/);
  await x(4);
  await z(-16.9);
  await use(page, room, /Turn the tail gate to Proof cup/);
  await x(-6);
  await z(-9.5);
  await release();
  await expect(room).toHaveAttribute('data-phase', 'return', { timeout: 20_000 });
  await expect(room).toHaveAttribute('data-proof', '8');
  await x(5);
  await z(-20.3);
  await use(page, room, /Lift the proof ledger/);
  await x(0);
  await z(11.9);
  await expect(room).toHaveAttribute('data-gates', '2');
  await use(page, room, /Sign the ledger at the south desk/);
  await use(page, room, /Return to West Spring/);
  await ready(spring);
  await walk(page, spring, 'x', 90.35);
  await walk(page, spring, 'z', -8.55);
  await use(page, spring, /Talk to Nadira/);
  await page.getByRole('button', { name: 'Start the public refill shift' }).click();
  await expect(spring).toHaveAttribute('data-marks', '404');
  await page.reload();
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest-stage', 'done');
  await expect(spring).toHaveAttribute('data-marks', '404');
  await spring.getByText(/Quest journal ·/).click();
  await expect(spring.getByRole('region', { name: 'Signed water charter' })).toContainText('Orchard share 5 units');
});

test.describe('narrow touchscreen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('finds the share drum and books both shares with 390 px touch controls', async ({ page, context }) => {
    test.setTimeout(195_000);
    await fixture(page, false, true);
    const spring = gameWorld(page), room = weirWorld(page);
    await ready(spring);
    await spring.getByRole('button', { name: /Enter Charter Weir/ }).tap();
    await ready(room);
    await expect(room).toHaveAttribute('data-supply', 'market');
    const touch = await context.newCDPSession(page);
    async function thumb(axis: 'x' | 'z', target: number) {
      const attribute = `data-player-${axis}`;
      const delta = async () => target - Number(await room.getAttribute(attribute));
      const directions = axis === 'x' ? ['Move left', 'Move right'] : ['Move up', 'Move down'];
      for (let step = 0; step < 16; step++) {
        const remaining = await delta();
        if (Math.abs(remaining) <= .65) return;
        const button = room.getByRole('button', { name: directions[Number(remaining > 0)], exact: true });
        await expect(button).toBeInViewport();
        const at = (await button.boundingBox())!;
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
        try { await page.waitForTimeout(Math.max(105, Math.min(500, Math.abs(remaining) * 170))); }
        finally { await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
        await page.waitForTimeout(160);
      }
      expect(Math.abs(await delta()), `Touch movement along ${axis} to ${target}`).toBeLessThanOrEqual(.65);
    }
    await thumb('z', 12);
    await thumb('x', -6);
    const assign = room.getByRole('button', { name: /Send Asha to the brass splitter/ });
    await expect(assign).toBeInViewport();
    await assign.tap();
    await expect(room.getByRole('status')).toHaveText(/Asha set.*Cistern/, { timeout: 9000 });
    const release = room.getByRole('button', { name: /Release 6 measures/ });
    await expect(release).toBeInViewport();
    await release.tap();
    await page.getByRole('button', { name: '2.5D', exact: true }).tap();
    await ready(room);
    await expect(room).toHaveAttribute('data-cistern', '5', { timeout: 14000 });
    await expect(room).toHaveAttribute('data-phase', 'shares');
    await expect(room.getByText(/Open center gate ·/)).toBeVisible();
    await thumb('x', 0);
    await thumb('z', 3.35);
    await expect(room.getByText(/Share drum · \d+ units W/)).toBeVisible();
    await thumb('x', -6);
    await touch.detach();
    const share = room.getByRole('button', { name: /Release 5 measures/ });
    await expect(share).toBeInViewport();
    await share.tap();
    await expect(room).toHaveAttribute('data-trough', '5', { timeout: 14000 });
    await room.getByRole('button', { name: /Wind the drum/ }).tap();
    await room.getByRole('button', { name: /Send Asha to the charter fork/ }).tap();
    await expect(room.getByRole('status')).toHaveText(/Asha set.*Growers’ junction/, { timeout: 9000 });
    await room.getByRole('button', { name: /Send Asha to the growers’ junction/ }).tap();
    await expect(room.getByRole('status')).toHaveText(/Asha set.*Growers’ beds/, { timeout: 9000 });
    await share.tap();
    await expect(room).toHaveAttribute('data-beds', '5', { timeout: 14000 });
    await expect(room.getByText('Ram crossing', { exact: true })).toBeVisible();
  });
});
