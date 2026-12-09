import { expect, test } from '@playwright/test';
import { appearanceKey, defaultAppearance } from '../src/character/appearance';

const profile = `mukaeb-west-spring-charter-v1:${appearanceKey(defaultAppearance)}`;
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const branch of ['nursery', 'growers'] as const) {
  test(`commissions the ${branch} draw through a bad sample and reload`, async ({ page }) => {
    test.setTimeout(100_000);
    await page.addInitScript(({ key, branch }) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({ tracked: 'first-light', marks: 233,
        progress: { 'first-light': 'done' }, flags: { marshAccepted: true, marshCleared: true, marshResolved: true,
          [branch === 'nursery' ? 'marshNursery' : 'marshGrowers']: true },
        marshCheckpoint: { solved: 3, intake: branch === 'nursery' ? 'reed' : 'stone', outcome: branch } }));
    }, { key: profile, branch });
    await page.goto('/#/west-spring');
    const world = page.getByRole('region', { name: 'West Spring world' });
    await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
    await expect(world).toHaveAttribute('data-quest', 'first-draw');
    await world.getByRole('button', { name: /Talk to Yasra/ }).tap();
    await world.getByRole('button', { name: 'Take the first-draw check' }).tap();
    await world.getByRole('button', { name: /Work the first-draw bench/ }).tap();

    const bench = world.getByRole('region', { name: branch === 'nursery' ? 'Reed nursery draw' : 'Orchard feeder draw' });
    await bench.getByRole('button', { name: 'Open the gate wide' }).tap();
    await expect(bench).toContainText(branch === 'nursery' ? 'The current drove the shoal out' : 'Silt reached the starter trays');
    await bench.getByRole('button', { name: 'Dump the test draw and reset the gate' }).tap();
    await page.getByRole('button', { name: '2.5D', exact: true }).tap();
    await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });

    if (branch === 'nursery') await bench.getByRole('button', { name: 'Fit the reed baffle' }).tap();
    else {
      await bench.getByRole('button', { name: 'Divert to the waste channel' }).tap();
      await bench.getByRole('button', { name: 'Open the gate wide' }).tap();
      await expect(bench).toContainText('The waste sample runs clear.');
    }
    await bench.getByRole('button', { name: 'Crack the gate for a small draw' }).tap();
    if (branch === 'growers') await bench.getByRole('button', { name: 'Return the outlet to the trays' }).tap();
    const verify = bench.getByRole('button', { name: /Commission the/ });
    await expect(verify).toBeInViewport();
    await verify.tap();
    await expect(world).toHaveAttribute('data-quest', 'hollow-bell');
    await expect(world.getByRole('status')).toContainText('Yasra posts the verified setting');
    await page.reload();
    await expect(world).toHaveAttribute('data-graphics', 'ready', { timeout: 35_000 });
    await expect(world).toHaveAttribute('data-quest', 'hollow-bell');
    await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).progress['first-draw'], profile)).toBe('done');
    await world.getByText(/Work crews ·/).tap();
    await expect(world.getByText(branch === 'nursery' ? /woven shoal refuges completed/ : /graded starter lots completed/)).toBeVisible();
  });
}
