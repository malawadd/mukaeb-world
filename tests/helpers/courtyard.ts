import { expect as assertions, type Page } from '@playwright/test';
import { tutorialMove, type TutorialView } from '../../src/tutorial/render/camera';
import { tutorialLayout } from '../../src/tutorial/sim/layout';

const origin = 'http://127.0.0.1:5220';
const expect = assertions.configure({ timeout: 14_000 });
const court = (page: Page) => page.locator('[data-courtyard]');
const captureRoot = process.env.MUKAEB_TUTORIAL_CAPTURES;
const saved = {
  version: 1, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender',
  faceStyleId: 'serious', eyeStyleId: 'sparkle', markingId: 'scar',
};

const directions = [
  [-1, -1, ['ArrowLeft', 'ArrowUp']], [0, -1, ['ArrowUp']], [1, -1, ['ArrowRight', 'ArrowUp']],
  [-1, 0, ['ArrowLeft']], [1, 0, ['ArrowRight']],
  [-1, 1, ['ArrowLeft', 'ArrowDown']], [0, 1, ['ArrowDown']], [1, 1, ['ArrowRight', 'ArrowDown']],
] as const;

async function capture(page: Page, name: string) {
  if (captureRoot) await page.screenshot({ path: `${captureRoot}/${name}.png`, animations: 'disabled' });
}

async function openLesson(page: Page, name: string) {
  await page.addInitScript((appearance) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true }));
  }, saved);
  await page.goto(origin);
  await page.getByRole('link', { name, exact: true }).click();
  await expect(court(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(court(page).locator('canvas')).toHaveCount(1);
}

async function hold(page: Page, keys: readonly string[], until: () => Promise<unknown>) {
  for (const key of keys) await page.keyboard.down(key);
  try { await until(); }
  finally { for (const key of keys) await page.keyboard.up(key); }
}

async function at(page: Page) {
  return court(page).evaluate((el) => {
    const { playerX, playerZ, playerYaw, view } = (el as HTMLElement).dataset;
    return { x: Number(playerX), z: Number(playerZ), yaw: Number(playerYaw), view: view as TutorialView };
  });
}

function direction(view: TutorialView, x: number, z: number) {
  return directions.map(([sx, sz, keys]) => {
    const movement = tutorialMove(view, sx, sz);
    const length = Math.hypot(movement.x, movement.z);
    return { keys, x: movement.x / length, z: movement.z / length };
  }).reduce((best, next) => next.x * x + next.z * z > best.x * x + best.z * z ? next : best);
}

async function moveTo(page: Page, goal: { x: number; z: number }, tolerance = .26) {
  await expect(court(page)).toHaveAttribute('data-handoff', 'false');
  for (let attempt = 0; attempt < 10; attempt++) {
    const current = await at(page);
    const dx = goal.x - current.x, dz = goal.z - current.z;
    const gap = Math.hypot(dx, dz);
    if (gap < tolerance) return;
    const move = direction(current.view, dx, dz);
    const length = Math.min(gap * .76, 1.55);
    await hold(page, move.keys, () => page.waitForFunction(({ from, vector, travel }) => {
      const state = (document.querySelector('[data-courtyard]') as HTMLElement).dataset;
      return (Number(state.playerX) - from.x) * vector.x + (Number(state.playerZ) - from.z) * vector.z >= travel;
    }, { from: current, vector: { x: move.x, z: move.z }, travel: length }, { timeout: 8000 }));
  }
  expect(await at(page)).toMatchObject({ x: expect.closeTo(goal.x, 0), z: expect.closeTo(goal.z, 0) });
}

async function face(page: Page, yaw: number, cast?: 'ember-bolt') {
  const current = await at(page);
  const move = direction(current.view, Math.sin(yaw), Math.cos(yaw));
  const rotation = Math.atan2(move.x, move.z);
  await hold(page, move.keys, async () => {
    await expect.poll(async () => Math.cos((await at(page)).yaw - rotation)).toBeGreaterThan(.999);
    if (cast) {
      await page.keyboard.press('KeyK');
      await expect(court(page)).toHaveAttribute('data-casting', cast);
    }
  });
}

async function approachMom(page: Page) {
  await moveTo(page, { x: 2.4, z: 4.65 });
  await moveTo(page, { x: -4, z: 4.9 });
  const { x, z } = tutorialLayout.magicMother;
  await moveTo(page, { x: x + .98, z: z - .42 });
}

async function startPractice(page: Page, speaker: 'Dad' | 'Mom') {
  await page.keyboard.press('KeyE');
  const dialogue = page.getByRole('dialog', { name: speaker });
  await expect(dialogue).toBeVisible();
  await expect(dialogue.getByRole('button', { name: 'Continue' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogue.getByRole('button', { name: 'Start practice' })).toBeEnabled();
  const mark = await at(page);
  await hold(page, ['ArrowRight'], async () => {
    await page.keyboard.press('Enter');
    await expect(dialogue).toBeHidden();
    await expect(court(page)).toHaveAttribute('data-handoff', 'false');
    await waitTicks(page, 8);
    await expect.poll(async () => Math.hypot((await at(page)).x - mark.x, (await at(page)).z - mark.z)).toBeLessThan(.04);
  });
}

async function view(page: Page, name: '2.5D' | '3D') {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(court(page)).toHaveAttribute('data-view', name === '3D' ? 'perspective' : 'overhead');
  await expect(court(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
}

async function waitTicks(page: Page, amount: number) {
  const tick = Number(await court(page).getAttribute('data-tick'));
  await expect.poll(async () => Number(await court(page).getAttribute('data-tick'))).toBeGreaterThanOrEqual(tick + amount);
}

export { approachMom, at, capture, court, direction, expect, face, hold, moveTo, openLesson, startPractice, view, waitTicks };
