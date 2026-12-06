import { test } from '@playwright/test';
import { tutorialLayout } from '../src/tutorial/sim/layout';
import { approachMom, at, capture, court, direction, expect, face, hold, moveTo, openLesson, startPractice, view, waitTicks } from './helpers/courtyard';

test('walks into the adult house, runs through the grounds and orbits without moving Mukaeb', async ({ page }) => {
  await openLesson(page, 'Sword Tutorial');
  const world = court(page);
  await moveTo(page, { x: 2.4, z: -4.2 });
  expect((await at(page)).z).toBeLessThan(-3.7);
  await capture(page, 'homestead-interior-3d');
  await moveTo(page, { x: 2.4, z: 4.7 });
  await waitTicks(page, 6);
  const position = await at(page);
  await page.mouse.move(648, 386);
  await page.mouse.down();
  await page.mouse.move(816, 414, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(Number(await world.getAttribute('data-camera-yaw')))).toBeGreaterThan(.5);
  await page.mouse.wheel(0, 270);
  await expect.poll(async () => Number(await world.getAttribute('data-camera-zoom'))).toBeGreaterThan(1.1);
  const yaw = await world.getAttribute('data-camera-yaw');
  await capture(page, 'homestead-orbit-3d');
  await view(page, '2.5D');
  expect(await at(page)).toMatchObject({ x: position.x, z: position.z });
  await capture(page, 'homestead-grounds-25d');
  await view(page, '3D');
  await expect(world).toHaveAttribute('data-camera-yaw', yaw!);
  await page.getByRole('button', { name: 'Center view' }).click();
  await expect(world).toHaveAttribute('data-camera-yaw', '0.000');
  await expect(world).toHaveAttribute('data-camera-zoom', '1.000');
  await moveTo(page, { x: 2.35, z: 10.8 });
  const walkDirection = direction('perspective', 0, 1);
  const beforeWalk = await at(page);
  await hold(page, walkDirection.keys, () => waitTicks(page, 29));
  await waitTicks(page, 6);
  const afterWalk = await at(page);
  await hold(page, ['Shift', ...walkDirection.keys], () => waitTicks(page, 29));
  await waitTicks(page, 6);
  const afterRun = await at(page);
  expect(afterRun.z - afterWalk.z).toBeGreaterThan(afterWalk.z - beforeWalk.z + .35);
  await moveTo(page, { x: 0, z: 16.35 });
  await moveTo(page, { x: 0, z: tutorialLayout.gate.z + 2.6 });
  await moveTo(page, { x: 0, z: 28.25 });
  expect((await at(page)).z).toBeGreaterThan(28);
});

test('Dad continues speaking across renderers while the courtyard simulation stays paused', async ({ page }) => {
  await openLesson(page, 'Sword Tutorial');
  await moveTo(page, { x: tutorialLayout.father.x, z: tutorialLayout.father.z - 1.24 });
  await page.keyboard.press('KeyE');
  const dialog = page.getByRole('dialog', { name: 'Dad' });
  await expect(dialog).toBeVisible();
  const world = court(page);
  const performance = world.locator('[data-conversation-line]');
  const elapsed = () => performance.getAttribute('data-conversation-ms').then(Number);
  const fixedTick = await world.getAttribute('data-tick');
  const fixedPosition = await at(page);
  await expect(performance).toHaveAttribute('data-conversation-line', 'dad-welcome');
  const { width, height } = page.viewportSize()!;
  const clip = { x: width * .28, y: height * .19, width: width * .44, height: height * .43 };
  let retainedAge = 0;
  for (const projection of ['3D', '2.5D'] as const) {
    if (projection === '2.5D') await view(page, projection);
    const before = await elapsed();
    expect(before).toBeGreaterThanOrEqual(retainedAge);
    await expect.poll(elapsed).toBeGreaterThan(before + 460);
    const first = await page.screenshot({ clip });
    await expect.poll(elapsed).toBeGreaterThan(before + 770);
    const second = await page.screenshot({ clip });
    expect(second.equals(first)).toBe(false);
    await expect(world).toHaveAttribute('data-tick', fixedTick!);
    expect(await at(page)).toMatchObject({ x: fixedPosition.x, z: fixedPosition.z });
    await expect(performance).toHaveAttribute('data-conversation-line', 'dad-welcome');
    await capture(page, `dad-conversation-motion-${projection === '3D' ? '3d' : '25d'}`);
    retainedAge = await elapsed();
  }
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(performance).toHaveAttribute('data-conversation-line', 'dad-demonstration');
  await expect(dialog.getByRole('button', { name: 'Start practice' })).toBeEnabled();
  await expect(world).toHaveAttribute('data-tick', fixedTick!);
});

test('sword preview teaches a miss, blocks and a nonlethal spar across the two cameras', async ({ page }) => {
  test.setTimeout(180_000);
  await openLesson(page, 'Sword Tutorial');
  await moveTo(page, { x: tutorialLayout.father.x, z: tutorialLayout.father.z - 1.24 });
  await expect(page.getByRole('button', { name: 'Talk to Dad E' })).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('dialog', { name: 'Dad' })).toBeVisible();
  await page.waitForTimeout(340);
  await capture(page, 'dad-dialogue-3d');
  const line = await page.getByRole('dialog').innerText();
  await view(page, '2.5D');
  await expect(page.getByRole('dialog')).toContainText(line.split('\n').find((text) => text.startsWith('Come over here'))!);
  await capture(page, 'dad-dialogue-25d');
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(court(page)).toHaveAttribute('data-handoff', 'false');
  await startPractice(page, 'Dad');
  await moveTo(page, { x: tutorialLayout.father.x + 2, z: tutorialLayout.father.z - 1.23 });
  await moveTo(page, { x: tutorialLayout.strikeStart.x, z: tutorialLayout.strikeStart.z + .36 }, .16);

  const w = court(page);
  await face(page, Math.PI);
  await page.keyboard.press('KeyJ');
  await expect(page.getByRole('status')).toHaveText('Face your target, then swing.');
  await expect(w).toHaveAttribute('data-progress', '0');
  await waitTicks(page, 18);
  await face(page, 0);
  await page.keyboard.press('KeyJ');
  await expect(w).toHaveAttribute('data-progress', '1');
  await waitTicks(page, 18);
  await page.keyboard.press('KeyJ');
  await expect(w).toHaveAttribute('data-stage', 'guard');
  await waitTicks(page, 4);
  await hold(page, ['KeyL'], async () => {
    await expect(w).toHaveAttribute('data-windup', 'true');
    await capture(page, 'held-guard-25d');
    await expect(w).toHaveAttribute('data-blocks', '1');
    await view(page, '3D');
    await expect(w).toHaveAttribute('data-blocks', '1');
    await expect(w).toHaveAttribute('data-health', '4');
  });
  await hold(page, ['KeyL'], () => expect(w).toHaveAttribute('data-stage', 'spar'));
  await capture(page, 'spar-hud-3d');
  for (let hit = 1; hit <= 3; hit++) {
    await hold(page, ['KeyL'], () => expect(w).toHaveAttribute('data-blocks', String(hit)));
    await page.keyboard.press('KeyJ');
    await expect(w).toHaveAttribute('data-progress', String(hit));
  }
  await page.getByRole('button', { name: 'Finish lesson' }).click();
  await expect(page.getByRole('dialog', { name: 'Training Complete' })).toBeVisible();
  await page.getByRole('button', { name: 'Restart lesson' }).click();
  await expect(w).toHaveAttribute('data-stage', 'approach');
  await expect(w).toHaveAttribute('data-progress', '0');
  await page.getByRole('button', { name: 'Back to title' }).click();
  await expect(page.getByRole('link', { name: 'Magic Tutorial', exact: true })).toBeVisible();
});

test('magic preview shares real spell outcomes, Focus and the lit lantern', async ({ page }) => {
  test.setTimeout(180_000);
  await openLesson(page, 'Magic Tutorial');
  await approachMom(page);
  await startPractice(page, 'Mom');
  await moveTo(page, tutorialLayout.magicStart, .14);
  const w = court(page);
  await page.keyboard.press('Digit1');
  await face(page, 0, 'ember-bolt');
  await expect(w).toHaveAttribute('data-focus', '7');
  await expect(w).toHaveAttribute('data-stage', 'frost');
  await view(page, '2.5D');
  await page.keyboard.press('Digit2');
  await expect(w).toHaveAttribute('data-selected-spell', 'frost-shard');
  for (let cast = 0; cast < 5 && await w.getAttribute('data-stage') === 'frost'; cast++) {
    await page.keyboard.press('KeyK');
    await expect.poll(async () => (await w.getAttribute('data-stage')) === 'focus' || (await w.getAttribute('data-casting')) === 'frost-shard').toBe(true);
    await expect(w).not.toHaveAttribute('data-casting', 'frost-shard');
  }
  await expect(w).toHaveAttribute('data-stage', 'focus');
  const rest = tutorialLayout.targets.rest;
  await moveTo(page, { x: rest.x - .36, z: rest.z - .38 }, .28);
  await expect(page.getByRole('button', { name: 'Restore Focus E' })).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(w).toHaveAttribute('data-focus', '8');
  await expect(w).toHaveAttribute('data-stage', 'lantern');
  await moveTo(page, tutorialLayout.lanternStart, .23);
  await page.keyboard.press('Digit1');
  await face(page, -Math.PI / 2, 'ember-bolt');
  await expect(w).toHaveAttribute('data-lantern', 'true');
  await expect(page.getByRole('dialog', { name: 'Mom' })).toBeVisible();
  await page.waitForTimeout(300);
  await capture(page, 'mom-debrief-25d');
  await page.getByRole('button', { name: 'Finish lesson' }).click();
  await page.getByRole('button', { name: 'Free spell practice' }).click();
  await expect(w).toHaveAttribute('data-stage', 'practice');
  await expect(page.getByLabel('Selected spell').locator('option:enabled')).toHaveCount(6);
  await view(page, '3D');
  await expect(w).toHaveAttribute('data-stage', 'practice');
  const position = await at(page);
  expect(await w.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!extension) return false;
    extension.loseContext();
    return true;
  })).toBe(true);
  await expect(w).toHaveAttribute('data-graphics', 'unavailable');
  await page.getByRole('button', { name: 'Retry view' }).click();
  await expect(w).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
  await expect(w).toHaveAttribute('data-stage', 'practice');
  expect(await at(page)).toEqual(position);
  await page.getByRole('button', { name: 'Finish practice' }).click();
  await expect(page.getByRole('dialog', { name: 'Training Complete' })).toBeVisible();
});

test.describe('390 px touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('keeps touch movement, spell selection and casting clear of the dialogue', async ({ page }) => {
    await openLesson(page, 'Magic Tutorial');
    const movement = (await page.getByRole('button', { name: 'Move right', exact: true }).boundingBox())!;
    const start = await at(page);
    const device = await page.context().newCDPSession(page);
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: movement.x + 22, y: movement.y + 22 }] });
    try {
      await expect.poll(async () => Math.abs((await at(page)).x - start.x)).toBeGreaterThan(.08);
    } finally {
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await device.detach();
    }
    await approachMom(page);
    await page.getByRole('button', { name: 'Talk to Mom', exact: true }).tap();
    await expect(page.getByRole('dialog', { name: 'Mom' })).toBeVisible();
    const speaking = court(page).locator('[data-conversation-line="mom-welcome"]');
    await expect.poll(() => speaking.getAttribute('data-conversation-ms').then(Number)).toBeGreaterThan(150);
    await capture(page, 'mom-dialogue-390');
    await page.getByRole('button', { name: 'Continue', exact: true }).tap();
    await page.getByRole('button', { name: 'Start practice', exact: true }).tap();
    await moveTo(page, tutorialLayout.magicStart, .14);
    const pad = page.getByRole('group', { name: 'Touch movement' });
    const spell = page.getByLabel('Selected spell');
    const cast = page.getByRole('button', { name: 'Cast', exact: true });
    await expect(pad).toBeVisible();
    await expect(spell).toBeVisible();
    await expect(cast).toBeVisible();
    const arrows = await Promise.all(['up', 'left', 'down', 'right'].map((name) =>
      pad.getByRole('button', { name: `Move ${name}`, exact: true }).boundingBox()));
    expect(new Set(arrows.map((box) => `${box?.x},${box?.y}`)).size).toBe(4);
    expect(arrows.every((box) => box && box.width >= 44 && box.height >= 44)).toBe(true);
    const left = (await pad.boundingBox())!;
    const right = (await spell.boundingBox())!;
    expect(left.x + left.width).toBeLessThan(right.x);
    expect((await cast.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await capture(page, 'spell-hud-390');
    await page.getByRole('button', { name: 'Aim at target' }).tap();
    await cast.tap();
    await expect(court(page)).toHaveAttribute('data-stage', 'frost');
    await spell.selectOption('frost-shard');
    await expect(court(page)).toHaveAttribute('data-selected-spell', 'frost-shard');
  });
});
