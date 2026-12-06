import { expect, test, type Page } from '@playwright/test';
import { guildWorkAtFrame, guildWorkSpriteFrames, type GuildWorkEvent } from '../src/character/animations/guildWork';
import type { GuildCostume } from '../src/character/rig/guildCostume';
import { guildDeskClerks } from '../src/market/guild/guildDeskClerks';
import { guildDesks } from '../src/market/guild/guildLayout';
import { approachDesk, button, close, enter, guildLaneFromPlaza, openDesk, panel, ready, square } from './helpers/guild';
import { actor } from './helpers/market';

test.skip(process.env.MUKAEB_TEST_MARKET !== '1', 'Run with a local Practice market journal.');
test.use({ reducedMotion: 'no-preference' });
const evidence = '.evidence/guild-at-work';
const workFrame = /^work-\d+$/;
const actions = {
  registrar: 'stamp', directory: 'mark', crier: 'call', comptroller: 'coin',
} satisfies Record<GuildCostume, GuildWorkEvent>;
const crierCall = (page: Page) => page.getByLabel('Tavi the Crier', { exact: true });

async function observeWork(page: Page, attribute: string) {
  await expect(actor(page)).toHaveAttribute(attribute, workFrame, { timeout: 8_000 });
  const start = await actor(page).getAttribute(attribute);
  await expect.poll(async () => {
    const frame = await actor(page).getAttribute(attribute);
    return frame !== null && workFrame.test(frame) && frame !== start;
  }, { timeout: 8_000, message: `${attribute} changes between rendered work frames` }).toBe(true);
}

async function observeAction(page: Page, role: GuildCostume, attribute: string) {
  await expect.poll(async () => {
    const frame = await actor(page).getAttribute(attribute);
    if (!frame || !workFrame.test(frame)) return null;
    const sampled = guildWorkSpriteFrames(role)[Number(frame.slice(5))];
    return sampled === undefined ? null : guildWorkAtFrame(role, sampled).event;
  }, { timeout: 12_000, intervals: [35, 50, 70], message: `${role} performs ${actions[role]} at the worktop` }).toBe(actions[role]);
}

for (const view of [{ button: '2.5D', id: 'overhead' }, { button: '3D', id: 'perspective' }] as const) {
  test(`Guild jobs pause for conversation and resume in ${view.button}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1120, height: 720 });
    await enter(page);
    if (view.id === 'perspective') await button(page, view.button).click();
    await ready(page);
    await expect(square(page)).toHaveAttribute('data-market-view', view.id);
    await guildLaneFromPlaza(page);
    const portraits = new Set<string>();

    for (const { id, guildCostume } of guildDesks) {
      const attribute = `data-work-${guildCostume}`;
      await approachDesk(page, id);
      await observeWork(page, attribute);
      await observeAction(page, guildCostume, attribute);
      if (guildCostume === 'crier') await expect(crierCall(page)).toContainText(/(?:WIND|GLASS) apiece/, { timeout: 12_000 });
      await page.screenshot({ path: `${evidence}/${guildCostume}-${view.id}-working.png` });

      await openDesk(page, id);
      await expect(actor(page)).toHaveAttribute(attribute, 'talk');
      await expect(crierCall(page)).toBeHidden();
      await expect(panel(page).getByText(guildDeskClerks[id].welcome, { exact: true })).toBeVisible();
      const portrait = panel(page).locator(`img[data-guild-portrait="${id}"]`);
      await expect(portrait).toBeVisible();
      await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      portraits.add((await portrait.getAttribute('src'))!);
      if (id === 'guild-registrar') await page.screenshot({ path: `${evidence}/registrar-${view.id}-conversation.png` });

      await close(page);
      await expect(panel(page)).toBeHidden();
      await observeWork(page, attribute);
      if (guildCostume === 'crier') {
        await expect(crierCall(page)).toContainText(/(?:WIND|GLASS) apiece/, { timeout: 12_000 });
        await page.screenshot({ path: `${evidence}/crier-${view.id}-resumed.png` });
      }
    }
    expect(portraits.size).toBe(4);
  });
}
