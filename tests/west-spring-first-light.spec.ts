import { expect, test, type Locator, type Page } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
const axes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] } as const;
const ready = (world: Locator) => expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });

async function move(page: Page, world: Locator, axis: keyof typeof axes, target: number) {
  const attribute = `data-player-${axis}`, label = await world.getAttribute('aria-label');
  const current = Number(await world.getAttribute(attribute)), margin = .21;
  const direction = Math.sign(target - current), key = axes[axis][Number(direction > 0)];
  if (Math.abs(target - current) <= margin) return;
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ label, attribute, direction, target, margin, key }) => {
      const value = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
      if (value == null || direction * (target - Number(value)) >= margin) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
      return true;
    }, { label, attribute, direction, target, margin, key }, { timeout: 18_000 });
  } finally { await page.keyboard.up(key); }
}

async function use(page: Page, world: Locator, label: RegExp, key = 'KeyE') {
  await expect(world.getByRole('button', { name: label })).toBeEnabled();
  await page.keyboard.press(key);
}

async function punt(page: Page, x: number, z: number, ending = false) {
  await page.evaluate(({ x, z, ending }) => new Promise<void>((resolve, reject) => {
    const keys = new Set<string>(), selector = '[aria-label="First Light Reserve world"]';
    let startedTick: number | undefined;
    function set(code: string, active: boolean) {
      if (active === keys.has(code)) return;
      window.dispatchEvent(new KeyboardEvent(active ? 'keydown' : 'keyup', { code }));
      if (active) keys.add(code);
      else keys.delete(code);
    }
    function finish(error?: string) {
      for (const key of keys) set(key, false);
      if (error) reject(new Error(error));
      else resolve();
    }
    function frame() {
      const node = document.querySelector<HTMLElement>(selector);
      if (!node) return finish('Reserve closed while punting');
      const at = node.dataset, px = Number(at.playerX), pz = Number(at.playerZ);
      if (ending ? at.raft === 'docked' : Math.hypot(x - px, z - pz) < .53) return finish();
      const vx = Number(at.raftVx), vz = Number(at.raftVz), tick = Number(at.marshTick);
      startedTick ??= tick;
      if (tick - startedTick > 1500 || at.raft === 'stalled') return finish(`Raft ${at.raft} at ${px}, ${pz} to ${x}, ${z}`);
      const flowX = (pz > 5.4 ? 1.22 : pz > -2.2 ? -.94 : pz > -8.2 ? .88 : -.52) + Math.sin(pz * .82 + tick * .026) * .39;
      const flowZ = -1.58 - Math.cos(px * .29 + pz * .42) * .61;
      const steer = ((x - px) * 2.1 - vx * .6 - flowX) / 4.6;
      const stroke = (flowZ - (z - pz) * 2.05 + vz * .6) / 4.25;
      const cadence = .11 + (tick % 11) / 12;
      set('KeyA', steer < -cadence);
      set('KeyD', steer > cadence);
      set('KeyW', stroke > cadence);
      set('KeyS', stroke < -cadence);
      requestAnimationFrame(frame);
    }
    frame();
  }), { x, z, ending });
}

test('proves the full nursery route with the physical raft, view switch, shore reload and Yasra receipt', async ({ page }) => {
  test.setTimeout(270_000);
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ tracked: 'silt-crown', marks: 179,
      progress: { 'silt-crown': 'done' }, flags: { crownAccepted: true, crownCleared: true, crownPublic: true, crownResolved: true } }));
  }, profile);
  await page.goto('/#/west-spring');
  const spring = page.getByRole('region', { name: 'West Spring world' });
  const room = page.getByRole('region', { name: 'First Light Reserve world' });
  await ready(spring);
  await expect(spring).toHaveAttribute('data-quest', 'first-light');
  const overhead = () => page.getByRole('button', { name: '2.5D', exact: true }).click();
  await overhead();
  await ready(spring);
  for (const [axis, value] of [['x', 90.4], ['z', 1.24], ['x', 94.7]] as const) await move(page, spring, axis, value);
  await use(page, spring, /Talk to Yasra/);
  await page.getByRole('button', { name: 'Take Yasra’s first-light commission' }).click();
  for (const [axis, value] of [['z', 1.18], ['x', 99.7], ['z', -1.69], ['x', 100.75]] as const) await move(page, spring, axis, value);
  await use(page, spring, /Enter First Light Reserve/);
  await ready(room);
  const x = (to: number) => move(page, room, 'x', to);
  const z = (to: number) => move(page, room, 'z', to);
  await x(-4);
  await z(13.35);
  await use(page, room, /Pick up cork clacker/);
  await use(page, room, /Ask Leena/, 'KeyK');
  await expect(room).toHaveAttribute('data-sluice', 'reed');
  await x(0);
  await z(12);
  await use(page, room, /Float a clacker/);
  await expect(room).toHaveAttribute('data-phase', 'crossing', { timeout: 32_000 });
  await z(10.7);
  await use(page, room, /Board the seed raft/);
  await expect(room).toHaveAttribute('data-boarded', 'true');
  await expect(room).toHaveAttribute('data-anchored', 'true');
  await expect(room).toHaveAttribute('data-player-z', '9.00');
  await use(page, room, /Cast off from the south slip/, 'KeyJ');
  await punt(page, -6.5, 7.3);
  await punt(page, -6.5, .75);
  await use(page, room, /Set anchor/, 'KeyJ');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await ready(room);
  await expect(room).toHaveAttribute('data-boarded', 'true');
  await expect(room).toHaveAttribute('data-checks', '1');
  await use(page, room, /Raise anchor/, 'KeyJ');
  await punt(page, 5.8, .75);
  await punt(page, 5.8, -6.15);
  await punt(page, 0, -6.15);
  await punt(page, 0, -14.6, true);
  await expect(room).toHaveAttribute('data-checks', '3');
  await expect(room).toHaveAttribute('data-solved', '2');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).marshCheckpoint?.solved, profile)).toBe(2);

  await page.reload();
  await ready(spring);
  await expect(spring.getByText(/Your reserve work is recorded/)).toBeVisible();
  await overhead();
  await ready(spring);
  await use(page, spring, /Enter First Light Reserve/);
  await ready(room);
  await expect(room).toHaveAttribute('data-phase', 'release');
  await page.setViewportSize({ width: 390, height: 844 });
  await x(-4);
  await use(page, room, /Pick up cork clacker/);
  await use(page, room, /Hand Leena the clacker/, 'KeyK');
  await expect(room).toHaveAttribute('data-gate', 'nursery');
  await x(0);
  await z(-13.55);
  await use(page, room, /Ask Fadil/, 'KeyK');
  await expect(room.getByText(/Heron clear \d+s/)).toBeVisible({ timeout: 8000 });
  await use(page, room, /Open the shoal pen/);
  await expect(room.getByRole('status')).toHaveText(/The juveniles are loose/);
  await x(2.65);
  const brush = room.getByRole('button', { name: /Brush the shoals toward the reed nursery/ });
  await expect(brush).toBeInViewport();
  const at = (await brush.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x + at.width / 2, y: at.y + at.height / 2 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
  await expect(room).toHaveAttribute('data-shoals', '3', { timeout: 12_000 });
  await expect(room).toHaveAttribute('data-cleared', 'true');
  await page.setViewportSize({ width: 1280, height: 800 });
  await use(page, room, /Return to West Spring/);
  await ready(spring);
  for (const [axis, value] of [['z', .85], ['x', 94.7]] as const) await move(page, spring, axis, value);
  await use(page, spring, /Talk to Yasra/);
  await page.getByRole('button', { name: 'Open the reed nursery' }).click();
  await expect(spring).toHaveAttribute('data-marks', '233');
  await spring.getByText(/Work crews ·/).click();
  await expect(spring.getByText('Nahla · Reed Reserve Landing')).toBeVisible();
});
