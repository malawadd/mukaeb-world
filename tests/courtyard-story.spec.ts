import { expect, test, type Page } from '@playwright/test';
import { appearanceKey } from '../src/character/appearance';
import { ATTACK_TICKS } from '../src/free-roam/sim/attackTiming';
import type { StorySlot } from '../src/story/model';
import { tutorialMove } from '../src/tutorial/render/camera';
import { tutorialLayout } from '../src/tutorial/sim/layout';

const storageKey = 'mukaeb-world:story-slots:v3';
const registeredName = 'Zokad';
const courtyard = (page: Page) => page.locator('[data-courtyard]');
const stage = (page: Page, value: string) => expect(courtyard(page)).toHaveAttribute('data-stage', value);
const checkpoint = (page: Page, value: string) => expect(page.locator('[data-story-checkpoint]'))
  .toHaveAttribute('data-story-checkpoint', value, { timeout: 20_000 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const keys = [
  { x: 0, z: -1, keys: ['w'] }, { x: 1, z: -1, keys: ['w', 'd'] },
  { x: 1, z: 0, keys: ['d'] }, { x: 1, z: 1, keys: ['s', 'd'] },
  { x: 0, z: 1, keys: ['s'] }, { x: -1, z: 1, keys: ['s', 'a'] },
  { x: -1, z: 0, keys: ['a'] }, { x: -1, z: -1, keys: ['w', 'a'] },
];

test.use({ reducedMotion: 'reduce' });

async function getSlots(page: Page): Promise<StorySlot[]> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').slots ?? [], storageKey);
}

async function hold(page: Page, chord: string[], wait: () => Promise<unknown>) {
  await Promise.all(chord.map((key) => page.keyboard.down(key)));
  try { await wait(); }
  finally { await Promise.all(chord.map((key) => page.keyboard.up(key))); }
}

function direction(x: number, z: number) {
  const options = keys.map((input) => {
    const movement = tutorialMove('overhead', input.x, input.z);
    const dot = (movement.x * x + movement.z * z) / Math.hypot(movement.x, movement.z);
    return { dot, chord: input.keys, yaw: Math.atan2(movement.x, movement.z) };
  });
  return options.reduce((best, item) => item.dot > best.dot ? item : best);
}

async function walkToPrompt(page: Page, target: { x: number; z: number }, name: string) {
  const prompt = page.getByRole('button', { name, exact: true });
  if (await prompt.isVisible()) return;
  const position = await courtyard(page).evaluate((element) => {
    const { playerX, playerZ } = (element as HTMLElement).dataset;
    return { x: Number(playerX), z: Number(playerZ) };
  });
  const { chord } = direction(target.x - position.x, target.z - position.z);
  await hold(page, chord, () => expect(prompt).toBeVisible({ timeout: 22_000 }));
}

async function walkAxis(page: Page, axis: 'x' | 'z', target: number) {
  const attr = `data-player-${axis}`;
  const offset = target - Number(await courtyard(page).getAttribute(attr));
  if (Math.abs(offset) <= .09) return;
  const sign = Math.sign(offset);
  const { chord } = direction(axis === 'x' ? sign : 0, axis === 'z' ? sign : 0);
  await hold(page, chord, () => page.waitForFunction(({ attr, sign, target }) => {
    const current = Number(document.querySelector('[data-courtyard]')?.getAttribute(attr));
    return sign * (current - target) >= 0;
  }, { attr, sign, target }, { timeout: 9_000 }));
}

async function tickAfter(page: Page, advance: number, whileStage: string) {
  const minimum = Number(await courtyard(page).getAttribute('data-tick')) + advance;
  await page.waitForFunction(({ minimum, whileStage }) => {
    const game = document.querySelector<HTMLElement>('[data-courtyard]');
    return game && (game.dataset.stage !== whileStage || Number(game.dataset.tick) >= minimum);
  }, { minimum, whileStage }, { timeout: 9_000 });
}

async function useOverhead(page: Page) {
  await expect(courtyard(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await button(page, '2.5D').click();
  await expect(courtyard(page)).toHaveAttribute('data-view', 'overhead');
  await expect(courtyard(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(courtyard(page)).toBeFocused();
}

async function mentorPractice(page: Page, mentor: 'Dad' | 'Mom') {
  await expect(page.getByRole('button', { name: `Talk to ${mentor} E` })).toBeVisible();
  await page.keyboard.press('e');
  const conversation = page.getByRole('dialog', { name: mentor, exact: true });
  await expect(conversation.getByRole('button', { name: 'Continue', exact: true })).toBeFocused();
  const greeting = conversation.locator('[aria-live="polite"] p');
  await expect(greeting).toContainText(new RegExp(`\\b${registeredName}\\b`));
  await expect(greeting).not.toContainText(/\bMukaeb\b/);
  const before = await courtyard(page).evaluate((element) => {
    const { playerX, playerZ } = (element as HTMLElement).dataset;
    return { playerX, playerZ };
  });
  await conversation.getByRole('button', { name: 'Continue', exact: true }).click();
  await conversation.getByRole('button', { name: 'Start practice', exact: true }).click();
  await expect(conversation).toBeHidden();
  await expect(courtyard(page)).toBeFocused();
  await expect(courtyard(page)).toHaveAttribute('data-player-x', before.playerX!);
  await expect(courtyard(page)).toHaveAttribute('data-player-z', before.playerZ!);
}

async function beginStory(page: Page) {
  let allowCourtyard: () => void = () => {};
  const courtyardModule = new Promise<void>((resolve) => { allowCourtyard = resolve; });
  const courtyardUrl = (url: URL) => url.pathname.endsWith('/src/tutorial/CourtyardTutorial.tsx');
  await page.route(courtyardUrl, async (route) => {
    await courtyardModule;
    await route.continue();
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Play Game', exact: true }).click();
  await page.getByRole('article', { name: 'Slot 1', exact: true }).getByRole('link', { name: 'New Game', exact: true }).click();
  await button(page, 'Mint').click();
  await button(page, 'Save appearance').click();
  await button(page, 'Skip opening').click();
  const certificate = page.getByRole('dialog', { name: 'Birth certificate', exact: true });
  await certificate.getByLabel('Character name').fill(registeredName);
  await certificate.getByRole('checkbox').check();
  await certificate.getByRole('button', { name: 'Sign birth certificate', exact: true }).click();
  await expect(certificate.locator('[data-certificate-signed]')).toBeVisible();
  try { await certificate.getByRole('button', { name: 'Continue', exact: true }).press('Enter', { timeout: 6_000 }); }
  catch (failure) { if (await certificate.isVisible()) throw failure; }
  const ending = page.locator('[data-origin-status="ready"][data-origin-shot="childhood"]');
  try {
    await expect(ending).toContainText('A few years later', { timeout: 20_000 });
    await checkpoint(page, 'prologue-ready');
    await expect(page.locator('[data-prologue-handoff]')).toHaveAttribute('data-prologue-handoff', 'holding');
    await expect(ending).toHaveCount(0);
    const still = page.locator('[data-prologue-still] canvas');
    await expect(still).toBeVisible();
    const visiblePixel = await still.evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')?.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
      return !!pixels && pixels[3] === 255 && (pixels[0] > 0 || pixels[1] > 0 || pixels[2] > 0);
    });
    expect(visiblePixel).toBe(true);
  } finally { allowCourtyard(); }
  await expect(page.getByRole('heading', { name: 'Sword Training', exact: true })).toBeVisible();
  await expect(ending).toHaveCount(0);
  await page.unroute(courtyardUrl);
  const [saved] = await getSlots(page);
  expect(saved).toMatchObject({ stage: 'prologue-ready', appearance: { skinToneId: 'mint' }, certificate: { displayName: registeredName } });
  return saved;
}

async function finishSwordDrills(page: Page) {
  await walkToPrompt(page, tutorialLayout.father, 'Talk to Dad E');
  await mentorPractice(page, 'Dad');
  await stage(page, 'strike');
  await walkAxis(page, 'z', tutorialLayout.father.z - 2.3);
  await walkAxis(page, 'x', tutorialLayout.strikeStart.x);
  await walkAxis(page, 'z', tutorialLayout.strikeStart.z);
  const aim = direction(0, 1);
  await hold(page, aim.chord, async () => {
    await expect(courtyard(page)).toHaveAttribute('data-player-yaw', aim.yaw.toFixed(3));
    await page.keyboard.press('j');
    await expect(courtyard(page)).toHaveAttribute('data-progress', '1');
  });
  await tickAfter(page, ATTACK_TICKS, 'strike');
  await page.keyboard.press('j');
  await stage(page, 'guard');
  await hold(page, ['l'], () => stage(page, 'spar'));
  for (let strike = 1; strike <= 3; strike++) {
    await hold(page, ['l'], () => expect(courtyard(page)).toHaveAttribute('data-blocks', String(strike), { timeout: 9_000 }));
    await page.keyboard.press('j');
    await expect(courtyard(page)).toHaveAttribute('data-progress', String(strike));
    if (strike < 3) await tickAfter(page, ATTACK_TICKS, 'spar');
  }
  await stage(page, 'debrief');
  await expect(courtyard(page)).toHaveAttribute('data-health', '4');
}

async function rejectNextCheckpointWrite(page: Page) {
  await page.evaluate((key) => {
    const manager = navigator.locks;
    const original = manager.request;
    manager.request = new Proxy(original, {
      apply(request, receiver, args) {
        if (args[0] === key) {
          manager.request = original;
          return Promise.reject(new DOMException('Temporarily unavailable', 'AbortError'));
        }
        return Reflect.apply(request, receiver, args);
      },
    });
  }, storageKey);
}

async function finishMagicDrills(page: Page) {
  await walkAxis(page, 'z', tutorialLayout.house.porch.maxZ + 1.8);
  await walkAxis(page, 'x', tutorialLayout.mother.x + 1.8);
  await walkToPrompt(page, tutorialLayout.mother, 'Talk to Mom E');
  await mentorPractice(page, 'Mom');
  await stage(page, 'ember');
  await page.keyboard.press('k');
  await stage(page, 'frost');
  await page.keyboard.press('2');
  await expect(courtyard(page)).toHaveAttribute('data-selected-spell', 'frost-shard');
  for (let cast = 0; cast < 4 && await courtyard(page).getAttribute('data-stage') === 'frost'; cast++) {
    await page.keyboard.press('k');
    await tickAfter(page, 64, 'frost');
  }
  await stage(page, 'focus');
  await walkAxis(page, 'z', tutorialLayout.mother.z - 1.45);
  await walkAxis(page, 'x', tutorialLayout.targets.rest.x - 1.2);
  await walkAxis(page, 'z', tutorialLayout.targets.rest.z);
  await walkToPrompt(page, tutorialLayout.targets.rest, 'Restore Focus E');
  await page.keyboard.press('e');
  await stage(page, 'lantern');
  await expect(courtyard(page)).toHaveAttribute('data-focus', '8');
  await walkAxis(page, 'z', tutorialLayout.lanternStart.z);
  await page.keyboard.press('1');
  await expect(courtyard(page)).toHaveAttribute('data-selected-spell', 'ember-bolt');
  const lantern = direction(-1, 0);
  await hold(page, lantern.chord, async () => {
    await expect(courtyard(page)).toHaveAttribute('data-player-yaw', lantern.yaw.toFixed(3));
    await page.keyboard.press('k');
    await expect(courtyard(page)).toHaveAttribute('data-casting', 'ember-bolt');
  });
  await stage(page, 'debrief');
  await expect(courtyard(page)).toHaveAttribute('data-lantern', 'true');
}

test('the adult courtyard saves the completed lessons in order and resumes the same Mukaeb', async ({ page }) => {
  test.setTimeout(210_000);
  const saved = await beginStory(page);
  await useOverhead(page);
  await expect(courtyard(page)).toHaveAttribute('data-appearance-key', appearanceKey(saved.appearance));
  await expect(courtyard(page)).toHaveAttribute('data-player-x', tutorialLayout.spawn.x.toFixed(3));
  await expect(courtyard(page)).toHaveAttribute('data-player-z', tutorialLayout.spawn.z.toFixed(3));
  await walkAxis(page, 'z', tutorialLayout.house.porch.maxZ + .45);
  await walkAxis(page, 'z', tutorialLayout.house.door.z - 4);
  await walkAxis(page, 'z', tutorialLayout.house.porch.maxZ + .45);
  const canvas = await courtyard(page).locator('canvas').elementHandle();
  await finishSwordDrills(page);
  await rejectNextCheckpointWrite(page);
  await button(page, 'Finish lesson').click();
  await expect(page.getByRole('alert')).toContainText('The checkpoint could not be saved.');
  await stage(page, 'debrief');
  await checkpoint(page, 'prologue-ready');
  expect(await getSlots(page)).toEqual([saved]);

  await button(page, 'Retry save').click();
  await checkpoint(page, 'sword-trained');
  await stage(page, 'approach');
  await expect(page.getByRole('heading', { name: 'Talk to Mom', exact: true })).toBeVisible();
  await expect(courtyard(page)).toHaveAttribute('data-view', 'overhead');
  expect(await courtyard(page).locator('canvas').evaluate((current, previous) => current === previous, canvas)).toBe(true);
  expect(await getSlots(page)).toEqual([{ ...saved, stage: 'sword-trained' }]);

  await page.reload();
  await checkpoint(page, 'sword-trained');
  await useOverhead(page);
  await expect(courtyard(page)).toHaveAttribute('data-appearance-key', appearanceKey(saved.appearance));
  await expect(page.getByRole('heading', { name: 'Talk to Mom', exact: true })).toBeVisible();
  await finishMagicDrills(page);
  await button(page, 'Continue to market').click();
  await checkpoint(page, 'tutorial-complete');
  await expect(page.getByRole('heading', { name: 'Caravan Exchange', exact: true })).toBeVisible();
  await expect(courtyard(page)).toHaveCount(0);
  expect(await getSlots(page)).toEqual([{ ...saved, stage: 'tutorial-complete' }]);

  await page.reload();
  await checkpoint(page, 'tutorial-complete');
  await expect(page.getByRole('heading', { name: 'Caravan Exchange', exact: true })).toBeVisible();
  await button(page, 'Return to save slots').click();
  const slot = page.getByRole('article', { name: 'Slot 1', exact: true });
  await expect(slot).toContainText(registeredName);
  await expect(slot).toContainText('Market Tour');
});
