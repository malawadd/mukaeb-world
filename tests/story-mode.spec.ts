import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../src/character/appearance';
import type { StorySlot } from '../src/story/model';

const saveSlots = (page: Page) => page.evaluate((): StorySlot[] => {
  return JSON.parse(localStorage.getItem('mukaeb-world:story-slots:v3') ?? '{}').slots ?? [];
});
const slotCard = (page: Page, slot: number) => page.getByRole('article', { name: `Slot ${slot}`, exact: true });

test('three slots isolate appearance and resume their own checkpoints', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play Game', exact: true }).click();
  await expect(page.getByRole('link', { name: 'New Game', exact: true })).toHaveCount(3);
  for (const [slot, tone] of [[1, 'Mint'], [2, 'Lavender'], [3, 'Warm light']] as const) {
    await slotCard(page, slot).getByRole('link', { name: 'New Game' }).click();
    await page.getByRole('button', { name: tone, exact: true }).click();
    await page.getByRole('button', { name: 'Save appearance' }).click();
    await expect(page.getByRole('heading', { name: 'A Light in the Court' })).toBeVisible();
    if (slot === 2) {
      await page.getByRole('button', { name: 'Skip opening' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: 'Back to save slots' }).click();
    } else {
      await page.goto('/#/story');
    }
    await expect(slotCard(page, slot).getByRole('link', { name: slot === 2 ? 'Sign birth certificate' : 'Continue', exact: true })).toBeVisible();
  }

  const initial = await saveSlots(page);
  expect(initial.map(({ slot, stage, appearance }) => [slot, stage, appearance.skinToneId])).toEqual([
    [1, 'opening', 'mint'], [2, 'birth-certificate', 'lavender'], [3, 'opening', 'warm-light'],
  ]);
  expect(new Set(initial.map(({ saveId }) => saveId)).size).toBe(3);
  await page.reload();
  await slotCard(page, 2).getByRole('link', { name: 'Sign birth certificate' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await saveSlots(page)).toEqual(initial);
});

test('migration preserves the completed legacy appearance and never imports it again', async ({ page }) => {
  const appearance = { ...defaultAppearance, skinToneId: 'lavender' as const, markingId: 'freckles' as const };
  await page.goto('/');
  await page.evaluate((saved) => localStorage.setItem('mukaeb-world:profile:v2', JSON.stringify({ appearance: saved, story: 'complete' })), appearance);
  await page.reload();
  await page.getByRole('link', { name: 'Play Game', exact: true }).click();
  await expect(slotCard(page, 1).getByText('Prologue Complete')).toBeVisible();
  await expect(page.getByRole('link', { name: 'New Game', exact: true })).toHaveCount(2);
  const [imported] = await saveSlots(page);
  expect(imported.appearance).toEqual(appearance);
  await slotCard(page, 1).getByRole('link', { name: 'Sign birth certificate' }).click();
  await page.getByLabel('Character name').fill('Aster Dune');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Sign birth certificate' }).click();
  await expect(page.getByRole('heading', { name: 'Prologue Complete', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Return to save slots' }).click();
  await page.reload();
  await expect(slotCard(page, 1).getByText('Aster Dune')).toBeVisible();
  expect(await saveSlots(page)).toMatchObject([{ ...imported, certificate: { fullName: expect.stringMatching(/^aster-dune-\d{4}\.mukaeb-preview\.eth$/) } }]);

  await page.goto('/#/seal-preview');
  await page.getByLabel('Seal to present').selectOption({ label: 'Aster Dune · Slot 1' });
  await page.getByRole('button', { name: 'Present my seal' }).click();
  await expect(page.getByRole('status')).toContainText('Welcome, Aster Dune.');
});

test('seal preview verifies fixture encounters, reports pending, and rejects mismatches', async ({ page }) => {
  await page.goto('/#/seal-preview');
  await page.getByRole('button', { name: 'Present my seal' }).click();
  await expect(page.getByRole('status')).toContainText('Rima: Welcome, Safa.');
  await page.getByLabel('Meet').selectOption({ label: 'Dune Archivist' });
  await page.getByRole('button', { name: 'Inspect contact seal' }).click();
  await expect(page.getByRole('status')).toContainText('archivist.story-preview.eth');
  await page.getByRole('button', { name: 'Present my seal' }).click();
  await expect(page.getByRole('status')).toContainText('Dune Archivist: Welcome, Safa.');
  await page.getByLabel('Example').selectOption({ label: 'Pending fixture' });
  await page.getByRole('button', { name: 'Present my seal' }).click();
  await expect(page.getByRole('status')).toHaveAttribute('data-verification', 'pending');
  await page.getByLabel('Example').selectOption({ label: 'Mismatched seal' });
  await page.getByRole('button', { name: 'Inspect contact seal' }).click();
  await expect(page.getByRole('status')).toHaveAttribute('data-verification', 'mismatch');
  await expect(page.getByRole('status')).not.toContainText('Welcome');
});

test('a duplicate reservation keeps the entered values for a retry', async ({ page }) => {
  const slots: StorySlot[] = ([1, 2] as const).map((slot) => ({
    slot, saveId: `claim-test-${slot}`, appearance: defaultAppearance, stage: 'complete',
  }));
  await page.goto('/');
  await page.evaluate((saved) => localStorage.setItem('mukaeb-world:story-slots:v3', JSON.stringify({ version: 3, slots: saved })), slots);
  await page.goto('/#/story/1');
  await page.getByLabel('Character name').fill('Iris Trail');
  await page.getByText('Edit registry handle', { exact: true }).click();
  await page.getByLabel('ENS handle').fill('iris-trail');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Sign birth certificate' }).click();
  await expect(page.getByRole('heading', { name: 'Prologue Complete' })).toBeVisible();

  await page.goto('/#/story/2');
  await page.getByLabel('Character name').fill('Iris Trail');
  await page.getByText('Edit registry handle', { exact: true }).click();
  await page.getByLabel('ENS handle').fill('iris-trail');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Sign birth certificate' }).click();
  await expect(page.getByRole('alert')).toContainText('already taken');
  await expect(page.getByLabel('Character name')).toHaveValue('Iris Trail');
  await expect(page.getByLabel('ENS handle')).toHaveValue('iris-trail');
  expect((await saveSlots(page))[1].certificate).toBeUndefined();
  await page.getByLabel('ENS handle').fill('iris-at-dawn');
  await page.getByRole('button', { name: 'Sign birth certificate' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Prologue Complete' })).toBeVisible();
  expect((await saveSlots(page)).map(({ certificate }) => certificate?.fullName)).toEqual([
    'iris-trail.mukaeb-preview.eth', 'iris-at-dawn.mukaeb-preview.eth',
  ]);
});
