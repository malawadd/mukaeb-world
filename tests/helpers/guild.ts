import { expect, type Page } from '@playwright/test';
import { defaultAppearance } from '../../src/character/appearance';
import { guildDeskClerks } from '../../src/market/guild/guildDeskClerks';
import { guildCrossing, guildDesks, guildEntrance, guildWorkBays, type GuildDesk } from '../../src/market/guild/guildLayout';
import { actor, walk } from './market';

export const square = (page: Page) => page.getByRole('region', { name: 'Caravan Exchange square' });
export const panel = (page: Page) => page.locator('[aria-labelledby="market-counter"]');
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const ready = (page: Page) => expect(square(page)).toHaveAttribute('data-graphics', 'ready', { timeout: 25_000 });
export const close = (page: Page) => button(page, 'Close').click();
export const aisleX = guildEntrance.x;
export const avenueZ = guildCrossing.z;

export async function align(page: Page, axis: 'x' | 'z', position: number, tolerance = .35) {
  let target = position;
  let actual = 0;
  for (let attempt = 0; attempt < 5; attempt++) {
    await walk(page, axis, target);
    actual = Number(await actor(page).getAttribute(`data-market-${axis}`));
    if (Math.abs(actual - position) < tolerance) return;
    target = position + Math.max(-.45, Math.min(.45, (actual - target) * .5));
  }
  expect(Math.abs(actual - position), `Approach lane ${axis}=${position}`).toBeLessThan(tolerance);
}

export async function enter(page: Page, firstPerson = false) {
  await page.addInitScript(({ appearance, firstPerson }) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify(appearance));
    localStorage.setItem('mukaeb-world:market-first-person', firstPerson ? 'on' : 'off');
  }, { appearance: defaultAppearance, firstPerson });
  await page.goto('/');
  await page.getByRole('link', { name: 'Caravan Exchange' }).click();
  await ready(page);
  await expect(page.getByLabel('Purse')).toContainText('40 WIND');
}

export async function guildLaneFromPlaza(page: Page) {
  await walk(page, 'z', avenueZ);
  await align(page, 'x', aisleX, .6);
}

export async function approachDesk(page: Page, id: GuildDesk) {
  const place = guildDesks.find((desk) => desk.id === id)!;
  const { x, z } = guildWorkBays[id].publicPoint;
  await align(page, 'x', aisleX, .6);
  await align(page, 'z', z - .2, .62);
  await walk(page, 'x', x);
  await expect(button(page, `Visit ${place.service}`)).toBeVisible();
}

export async function openDesk(page: Page, id: GuildDesk) {
  const place = guildDesks.find((desk) => desk.id === id)!;
  await page.keyboard.press('KeyE');
  await expect(panel(page).getByRole('heading', { name: place.service, exact: true })).toBeVisible();
  await expect(panel(page).getByText(guildDeskClerks[id].name, { exact: true })).toBeVisible();
}

export async function desk(page: Page, id: GuildDesk) {
  await approachDesk(page, id);
  await openDesk(page, id);
}
