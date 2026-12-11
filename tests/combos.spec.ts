import { expect, test } from '@playwright/test';

for (const tier of ['low', 'high']) {
  test(`builds and scrubs a mixed combo against the full roster on ${tier}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(mode => localStorage.setItem('mukaeb-world:graphics-quality:v1', mode), tier);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (tier === 'low') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/animations/combat');
    await page.getByRole('link', { name: 'Combos' }).click();
    const stage = page.getByRole('region', { name: 'Combo stage' });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const sequence = page.getByRole('list', { name: 'Combo sequence' });
    const head = page.getByRole('slider', { name: 'Playhead' });
    await expect(page.getByRole('heading', { name: 'Combo Studio' })).toBeFocused();
    await expect(stage).toHaveAttribute('data-graphics', 'ready', { timeout: 20_000 });
    await expect(stage).toHaveAttribute('data-partner', 'silt-hound');
    await expect(button('Play')).toBeVisible();
    await page.getByRole('combobox', { name: 'Combo preset' }).selectOption({ label: 'Sword dance' });
    await expect(sequence.getByRole('listitem')).toHaveCount(5);
    await button('Clear').click();
    await expect(head).toBeDisabled();
    for (const move of ['Outward slash', 'One-two', 'Finisher']) await button(move).click();
    await button('Preview step 2 One-two').click();
    await expect(head).toHaveValue('21');
    await expect(stage).toHaveAttribute('data-move', 'twin');
    const roster = page.getByRole('group', { name: 'Sparring partner' }).getByRole('button');
    await expect(roster).toHaveCount(8);
    for (const view of ['2.5D', '3D']) {
      await button(view).click();
      for (const partner of await roster.all()) {
        await partner.click();
        await expect(stage).toContainText('Mukaeb vs. ' + await partner.innerText());
        await expect(head).toHaveValue('21');
      }
    }
    await button('Rotate left').click();
    await button('Reset view').click();
    const canvas = stage.locator('canvas');
    await expect(canvas).toHaveCount(1);
    const original = await canvas.screenshot();
    await page.getByRole('checkbox', { name: 'Effects' }).uncheck();
    expect((await canvas.screenshot()).equals(original)).toBe(false);
    await button('Remove step 1').click();
    for (const id of ['3', '7', '8', '0']) await page.keyboard.press(id);
    await expect(sequence.getByRole('listitem')).toHaveCount(6);
    await expect(button('Cloud hook')).toBeDisabled();
    await button('Remove step 6').click();
    await expect(button('Cloud hook')).toBeEnabled();
    if (tier === 'low') expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });
}

test('queues live input, pauses, replays and restores the separate build', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/animations/combos');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const sequence = page.getByRole('list', { name: 'Combo sequence' });
  await expect(page.locator('[data-graphics=ready] canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('0.25');
  await button('Live').click();
  await page.keyboard.press('1');
  await page.keyboard.press('6');
  await button('Finisher').click();
  await button('Pause').click();
  await expect(sequence.getByRole('listitem')).toHaveText(['Outward slash', 'One-two', 'Finisher']);
  await button('Preview step 3 Finisher').click();
  await page.getByRole('slider', { name: 'Playhead' }).press('End');
  await button('Play').click();
  await expect(page.locator('[data-move=slash]')).toBeVisible();
  await button('Build').click();
  await expect(page.getByRole('combobox', { name: 'Combo preset' })).toHaveValue('Dusk relay');
  await expect(sequence.getByRole('listitem')).toHaveCount(4);
});

test.describe('touch combo controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  test('accepts a second tap during recovery and starts fresh after playback', async ({ page }) => {
    await page.goto('/#/animations/combos');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const head = page.getByRole('slider', { name: 'Playhead' });
    const steps = page.getByRole('list', { name: 'Combo sequence' }).getByRole('listitem');
    await expect(page.locator('[data-graphics=ready] canvas')).toBeVisible({ timeout: 20_000 });
    await button('Live').tap();
    await button('Outward slash').tap();
    await head.fill('20');
    await button('Cloud hook').tap();
    await expect(steps).toHaveText(['Outward slash', 'Cloud hook']);
    await expect(head).toHaveAttribute('max', '55');
    await expect(button('Play')).toBeVisible({ timeout: 10_000 });
    await button('Aerial cut').tap();
    await expect(steps).toHaveText(['Aerial cut']);
  });
});
