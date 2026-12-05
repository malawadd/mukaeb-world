import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ actionTimeout: 12_000 });

async function chooseCharacter(select: Locator, name: string) {
  const option = await select.getByRole('option', { name }).getAttribute('value');
  if (option === null) throw new Error(`Missing selector value for ${name}.`);
  await select.selectOption(option);
}

async function createPreviewCharacter(page: Page, name: string, fullName: string, customize: boolean) {
  await page.getByRole('button', { name: 'Create preview character', exact: true }).click();
  const creator = page.getByRole('dialog', { name: 'Create a preview character' });
  await creator.getByLabel('Character name').fill(name);
  await creator.getByLabel('ENS handle').fill(fullName.split('.')[0]);
  if (customize) {
    await creator.locator('summary').filter({ hasText: 'Customize appearance' }).click();
    await creator.getByRole('combobox', { name: 'Outfit', exact: true }).selectOption('traveler', { timeout: 10_000 });
  }
  await expect(creator.getByText(fullName, { exact: true })).toBeVisible();
  await creator.getByRole('checkbox').check();
  await creator.getByRole('button', { name: 'Sign and create character' }).click();
  await expect(creator).toBeHidden();
  await expect(page).toHaveURL(/#\/seal-preview$/);
}

async function expectVerified(page: Page, action: string, fullName: string) {
  const result = page.locator('[data-verification]');
  await expect.poll(async () => {
    await page.getByRole('button', { name: action }).click();
    return result.getAttribute('data-verification');
  }, { timeout: 180_000, intervals: [1_000, 3_000, 5_000] }).toBe('verified');
  await expect(result).toContainText(fullName);
}

test('creates two live Sepolia preview characters and verifies their encounter without using story slots', async ({ page }, testInfo) => {
  const parent = process.env.MUKAEB_TEST_SEPOLIA_PARENT;
  const origin = process.env.MUKAEB_TEST_ORIGIN ?? '';
  test.skip(process.env.MUKAEB_TEST_SEAL_PREVIEW_SEPOLIA !== '1' || !parent || !/^http:\/\/(?:127\.0\.0\.1|localhost):5220\/?$/.test(origin),
    'Explicitly opt into live Sepolia publishing against the local preview on port 5220.');
  test.setTimeout(260_000);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/#/seal-preview');
  await expect(page.getByRole('heading', { name: 'Seal Interaction Preview' })).toBeVisible();
  const suffix = Date.now().toString(36);
  const presenter = { name: 'Cinder of Windscar', ens: `preview-qa-${suffix}-a.${parent}` };
  const contact = { name: 'Reed of Windscar', ens: `preview-qa-${suffix}-b.${parent}` };
  await createPreviewCharacter(page, presenter.name, presenter.ens, true);
  await createPreviewCharacter(page, contact.name, contact.ens, false);
  await page.reload();
  await chooseCharacter(page.getByLabel('Presenting character'), presenter.name);
  await chooseCharacter(page.getByLabel('Meet'), contact.name);

  await expectVerified(page, 'Present my seal', presenter.ens);
  await expect(page.locator('[data-verification]')).toContainText(`${contact.name}: Welcome, ${presenter.name}.`);
  await expectVerified(page, 'Inspect contact seal', contact.ens);
  await page.screenshot({ path: testInfo.outputPath('preview-verified.png'), fullPage: true });

  await chooseCharacter(page.getByLabel('Presented seal'), contact.name);
  await page.getByRole('button', { name: 'Present my seal' }).click();
  await expect(page.locator('[data-verification]')).toHaveAttribute('data-verification', 'mismatch');

  await page.goto('/#/story');
  await expect(page.getByRole('link', { name: 'New Game', exact: true })).toHaveCount(3);
});
