import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import { bosses, keeperPath } from '../src/dungeons/catalog';

test('training grounds open every study and link back to the keepers', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Training grounds' }).click();
  const tabs = page.getByRole('navigation', { name: 'Animation library' });
  await expect(tabs.getByRole('link', { name: 'Combos' })).toHaveAttribute('aria-current', 'page');
  for (const label of ['Hand Gear', 'Textures', 'VFX', 'Combat Motion', 'Creatures', 'Mukaeb']) {
    const tab = tabs.getByRole('link', { name: label, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/#\/training(?:\/\w+)?$/);
  }
  await tabs.getByRole('link', { name: 'Keepers' }).click();
  await expect(page.getByRole('heading', { name: 'The Seven Keepers' })).toBeVisible();
});

test('the title links to each dungeon and arena, with a full guide at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/');
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  for (const boss of bosses) {
    await expect(link('Enter ' + boss.dungeon)).toHaveAttribute('href', keeperPath(boss, 'dungeon'));
    await expect(link(boss.name + ' boss arena')).toHaveAttribute('href', keeperPath(boss, 'arena'));
  }
  await page.getByRole('link', { name: /Field guide/ }).click();
  await expect(page.getByRole('heading', { name: 'The Seven Keepers' })).toBeFocused();
  for (const boss of bosses) {
    await link(boss.name).click();
    await expect(page.getByText(boss.lore)).toBeVisible();
    await expect(page.getByText(boss.pattern)).toBeVisible();
    await expect(page.getByText(boss.reward)).toBeVisible();
    await expect(page.locator('main canvas')).toHaveCount(1);
    await expect(link('Enter dungeon')).toHaveAttribute('href', keeperPath(boss, 'dungeon'));
    await expect(link('Boss arena')).toHaveAttribute('href', keeperPath(boss, 'arena'));
  }
  await page.getByRole('button', { name: 'Gear special' }).click();
  await expect(page.getByRole('heading', { name: 'Magnet mitts', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Graphics quality' }).selectOption('low');
  await link('Enter dungeon').click();
  const game = page.locator('[data-dungeon=magnet]');
  await expect(game).toHaveAttribute('data-stage', 'trial');
  await expect(game).toHaveAttribute('data-room', '0');
  await expect(page.getByRole('img', { name: 'Map of Lift Nine' })).toBeVisible();
  await expect(game.locator('canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'Overhead view' }).click();
  await expect(game).toHaveAttribute('data-stage', 'trial');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Leave dungeon' }).click();
  await expect(page.getByRole('combobox', { name: 'Equipped hands' })).toHaveValue('bare');
  await link('Fight preview').click();
  await expect(game).toHaveAttribute('data-preview', 'true');
  await expect(game).toHaveAttribute('data-stage', 'arena');
  await page.getByRole('button', { name: 'Leave dungeon' }).click();
  await link('Trial preview').click();
  await expect(game).toHaveAttribute('data-preview', 'true');
  await expect(game).toHaveAttribute('data-stage', 'trial');
});

test('a real keeper victory persists after reload, supports another round and carries into West Spring', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Suhail boss arena' }).click();
  const game = page.locator('[data-dungeon=cannon]');
  await expect(game).toHaveAttribute('data-stage', 'arena');
  await expect(game).toHaveAttribute('data-gear', 'bare');
  await expect(page.getByRole('button', { name: 'Sword' })).toBeEnabled();
  const won = page.getByRole('heading', { name: 'Suhail defeated' });
  // Follow the player-facing map. A sanctum requires real movement and both star seals.
  const held = new Set<string>();
  const phases = new Set<string>();
  let n = 0;
  await expect(game.locator('[data-marker=keeper]')).toBeVisible();
  for (let i = 0; i < 470; i++) {
    if (await game.getAttribute('data-stage') !== 'arena') break;
    const { x, z, phase } = await game.evaluate(el => {
      const player = el.querySelector<HTMLElement>('[data-marker=player]')!;
      const goal = el.querySelector<HTMLElement>('[data-marker=objective]') ?? el.querySelector<HTMLElement>('[data-marker=keeper]')!;
      return {
        x: parseFloat(goal.style.left) - parseFloat(player.style.left),
        z: parseFloat(goal.style.top) - parseFloat(player.style.top),
        phase: el.getAttribute('data-ritual')!,
      };
    });
    phases.add(phase);
    const atTarget = Math.hypot(x, z) < (phase === 'active' ? 2.8 : 11);
    const keys = new Set<string>();
    if (!atTarget) {
      if (Math.abs(x) * 2.44 >= Math.abs(z)) keys.add(x > 0 ? 'd' : 'a');
      if (Math.abs(z) * 2.44 >= Math.abs(x)) keys.add(z > 0 ? 's' : 'w');
    }
    for (const key of held) if (!keys.has(key)) { await page.keyboard.up(key); held.delete(key); }
    for (const key of keys) if (!held.has(key)) { await page.keyboard.down(key); held.add(key); }
    if (atTarget && phase !== 'active') await page.keyboard.press(n++ % 3 === 2 ? 'k' : 'j');
    await page.waitForTimeout(90);
  }
  for (const key of held) await page.keyboard.up(key);
  expect([...phases]).toEqual(['waiting', 'active', 'done']);
  await expect(won).toBeVisible();
  const gear = page.getByRole('combobox', { name: 'Equipped hands' });
  await expect(gear).toHaveValue('cannon');
  await page.getByRole('link', { name: 'Fight again' }).click();
  await expect(game).toHaveAttribute('data-gear', 'cannon');
  await page.getByRole('button', { name: 'Leave dungeon' }).click();
  await page.reload();
  await expect(gear).toHaveValue('cannon');
  await gear.selectOption('bare');
  await page.getByRole('button', { name: 'Equip Star cannon' }).click();
  await page.goto('/#/west-spring');
  const world = page.getByRole('region', { name: 'West Spring world' });
  for (const view of ['3D', '2.5D']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 30_000 });
    await expect(world).toHaveAttribute('data-gear', 'cannon');
  }
  expect(errors).toEqual([]);
});

test('equipped hand gear survives switching Basin renderers', async ({ page }) => {
  await page.addInitScript(appearance => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:keepers:v1', JSON.stringify({ defeated: ['gloves'], equipped: 'gloves' }));
  }, defaultAppearance);
  await page.goto('/#/free-roam');
  const world = page.getByRole('region', { name: 'Free Roam world' });
  await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  await expect(world).toHaveAttribute('data-gear', 'gloves');
  await page.getByRole('button', { name: '2.5D', exact: true }).click();
  await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
  await expect(world).toHaveAttribute('data-gear', 'gloves');
});
