import type { Locator, Page } from '@playwright/test';

export async function walkWestSpring(page: Page, world: Locator, axis: 'x' | 'z', target: number, run = false) {
  const label = await world.getAttribute('aria-label'), attribute = `data-player-${axis}`;
  const start = Number(await world.getAttribute(attribute));
  try {
    await page.evaluate(({ label, attribute, target, axis, run }) => new Promise<void>((resolve, reject) => {
      const keys = axis === 'x' ? ['KeyA', 'KeyD'] : ['KeyW', 'KeyS'];
      const held = new Set<string>();
      const start = performance.now();
      function setKey(code: string, pressed: boolean) {
        if (held.has(code) === pressed) return;
        window.dispatchEvent(new KeyboardEvent(pressed ? 'keydown' : 'keyup', { code }));
        if (pressed) held.add(code);
        else held.delete(code);
      }
      function advance(now: number) {
        const value = document.querySelector(`[aria-label="${label}"]`)?.getAttribute(attribute);
        const delta = value == null ? Infinity : target - Number(value);
        const finished = Math.abs(delta) < .22;
        const expired = now - start > 25_000;
        setKey(keys[0], !finished && !expired && delta < 0);
        setKey(keys[1], !finished && !expired && delta > 0);
        setKey('ShiftLeft', run && !finished && !expired && Math.abs(delta) > 2.25);
        if (finished) resolve();
        else if (expired) reject(Error('Walking input stalled'));
        else requestAnimationFrame(advance);
      }
      requestAnimationFrame(advance);
    }), { label, attribute, target, axis, run });
  } catch (cause) {
    throw new Error(`Could not reach ${target} from ${start} on ${axis}. At ${await world.getAttribute('data-player-x')}, ${await world.getAttribute('data-player-z')}.`, { cause });
  }
}
