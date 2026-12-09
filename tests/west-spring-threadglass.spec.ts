import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';
import { walkWestSpring as walk } from './westSpringWalk';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
async function handle(page: Page, world: Locator, label: RegExp, key = 'KeyE') {
  await expect(world.getByRole('button', { name: label })).toBeEnabled();
  await page.keyboard.press(key);
}

test('walks a three-seal impression route, returns the folio, and keeps the receipt', async ({ page }) => {
  test.setTimeout(220_000);
  await page.addInitScript(key => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ tracked: 'hollow-bell', marks: 482, progress: { 'hollow-bell': 'done' },
      flags: { hollowGarden: true, hollowResolved: true, hollowAccepted: true, hollowCleared: true,
        marshAccepted: true, marshCleared: true } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const room = page.getByRole('region', { name: 'Threadglass Archive world' });
  const switchTo = async (view: '3D' | '2.5D', world: Locator) => {
    await page.getByRole('button', { name: view, exact: true }).click();
    await ready(world);
  };
  await ready(spring);
  await switchTo('2.5D', spring);
  await handle(page, spring, /Talk to Suri/);
  await page.getByRole('button', { name: 'Take Suri’s impression order' }).click();
  await walk(page, spring, 'x', 104.85);
  await handle(page, spring, /Enter Threadglass Archive/);
  await ready(room);
  await expect(room).toHaveAttribute('data-supply', 'felt');
  const x = (to: number, run = false) => walk(page, room, 'x', to, run);
  const z = (to: number, run = false) => walk(page, room, 'z', to, run);

  await z(11);
  await x(-5);
  await handle(page, room, /Read the west fabric strip/);
  await x(5);
  await handle(page, room, /Read the east fabric strip/);
  await expect(room).toHaveAttribute('data-phase', 'archive');
  await z(7.1);
  await x(0);

  const record = () => handle(page, room, /Start recording footsteps/, 'KeyJ');
  const release = () => handle(page, room, /Release the recorded trail/, 'KeyJ');
  const keeper = () => handle(page, room, /Send keeper to .+ latch/, 'KeyK');
  await keeper();
  await record();
  await x(-6, true);
  await z(0, true);
  await release();
  await switchTo('3D', room);
  await expect(room).toHaveAttribute('data-beat', '1', { timeout: 20_000 });
  await switchTo('2.5D', room);

  await z(8.4, true);
  await x(3.1);
  await handle(page, room, /Select knot chalk/);
  await expect(room).toHaveAttribute('data-mode', 'knot');
  await x(0);
  await z(7.1);
  await record();
  await x(-6, true);
  await z(0, true);
  await x(6, true);
  await z(-5, true);
  await handle(page, room, /Pin a pause into this footprint/);
  await release();
  await x(8.5);
  await expect(room.getByRole('button', { name: /Lock the east latch/ })).toBeEnabled({ timeout: 18_000 });
  await page.keyboard.press('KeyE');
  await expect(room).toHaveAttribute('data-beat', '2');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).threadglassCheckpoint?.beat, profile)).toBe(2);
  await page.reload();
  await ready(spring);
  await switchTo('2.5D', spring);
  await handle(page, spring, /Enter Threadglass Archive/);
  await ready(room);
  await expect(room).toHaveAttribute('data-beat', '2');

  await z(7.1, true);
  await keeper();
  await record();
  await x(6, true);
  await z(-5, true);
  await x(-6, true);
  await z(0, true);
  await x(0, true);
  await z(-13, true);
  await release();
  await expect(room).toHaveAttribute('data-phase', 'return', { timeout: 23_000 });

  await z(-16.2);
  await handle(page, room, /Lift the released folio/);
  await x(6, true);
  await z(8.1, true);
  await x(0, true);
  await z(12.1, true);
  await handle(page, room, /Set the folio on the south worktable/);
  await expect(room).toHaveAttribute('data-phase', 'clear');
  await handle(page, room, /Return to West Spring/);
  await ready(spring);
  await walk(page, spring, 'x', 101.5);
  await handle(page, spring, /Talk to Suri/);
  await page.getByRole('button', { name: 'Issue the public draw plates' }).click();
  await expect(spring).toHaveAttribute('data-marks', '531');
  await spring.getByText(/Work crews ·/).click();
  await expect(spring.getByText('Kamal · Imprint shop')).toBeVisible();
  await page.reload();
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'common-draw');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).progress['threadglass-archive'], profile)).toBe('done');
  await expect(spring).toHaveAttribute('data-marks', '531');
});

test('reads the first fabric strip from the resin route at 390 px using touch only', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.addInitScript(key => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({ tracked: 'threadglass-archive', marks: 291,
        progress: { 'hollow-bell': 'done', 'threadglass-archive': 'archive' },
        flags: { hollowTrade: true, hollowResolved: true, hollowCleared: true, threadglassAccepted: true } }));
    }, profile);
    await page.goto('/#/west-spring');
    const spring = page.getByRole('region', { name: 'West Spring world' }), room = page.getByRole('region', { name: 'Threadglass Archive world' });
    await ready(spring);
    await spring.getByRole('button', { name: /Enter Threadglass Archive/ }).tap();
    await ready(room);
    await expect(room).toHaveAttribute('data-supply', 'resin');
    await page.getByRole('button', { name: '2.5D', exact: true }).tap();
    await ready(room);
    const touch = await context.newCDPSession(page);
    async function thumb(name: string, axis: 'x' | 'z', end: number) {
      const button = room.getByRole('button', { name, exact: true });
      await expect(button).toBeInViewport();
      const at = (await button.boundingBox())!, attribute = `data-player-${axis}`;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
      try {
        await page.waitForFunction(({ attribute, end }) => {
          const value = document.querySelector('[aria-label="Threadglass Archive world"]')?.getAttribute(attribute);
          return value != null && Number(value) < end;
        }, { attribute, end }, { timeout: 8_000 });
      } finally {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
    }
    await thumb('Move up', 'z', 11.2);
    await thumb('Move left', 'x', -4.85);
    const strip = room.getByRole('button', { name: /Read the west fabric strip/ });
    await expect(strip).toBeInViewport();
    await strip.tap();
    await expect(room.getByText(/West strip read · East strip unread/)).toBeVisible();
  } finally { await context.close(); }
});
