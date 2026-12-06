import { expect, test } from '@playwright/test';

test('a real Sepolia signing resumes the opening and publishes the seal', async ({ page }, testInfo) => {
  const parent = process.env.MUKAEB_TEST_SEPOLIA_PARENT;
  test.skip(!parent || !process.env.MUKAEB_TEST_ORIGIN, 'Set the managed Sepolia parent and the origin of a Sepolia-backed build.');
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/');
  await page.getByRole('link', { name: 'Play Game', exact: true }).click();
  const slot = page.getByRole('article', { name: 'Slot 1', exact: true });
  await slot.getByRole('link', { name: 'New Game' }).click();
  await page.getByRole('button', { name: 'Mint', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  await page.getByRole('button', { name: 'Skip opening' }).click();

  const certificate = page.getByRole('dialog', { name: 'Birth certificate' });
  await expect(certificate).toBeVisible();
  await page.reload();
  await expect(certificate).toBeVisible();
  await expect(page.locator('[data-origin-frame]')).toHaveAttribute('data-origin-frame', '1272');
  const label = `story-qa-${Date.now().toString(36)}`;
  const fullName = `${label}.${parent}`;
  await certificate.getByLabel('Character name').fill('Safa of Windscar');
  await certificate.getByRole('button', { name: 'Edit registry handle' }).click();
  await certificate.getByLabel('ENS handle').fill(label);
  await expect(certificate.getByText(fullName, { exact: true })).toBeVisible();
  await expect(certificate.getByText(/this address and seal will be public on ENS/i)).toBeVisible();
  await certificate.getByRole('checkbox').check();
  await page.screenshot({ path: testInfo.outputPath('sepolia-certificate.png') });
  await certificate.getByRole('button', { name: 'Sign birth certificate' }).click();
  await expect(certificate.locator('[data-certificate-signed]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('sepolia-signed-certificate.png') });
  await expect(certificate).toBeHidden();
  const tutorial = page.locator('[data-story-checkpoint="prologue-ready"]').getByRole('heading', { name: 'Sword Training', exact: true });
  await expect(tutorial).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(tutorial).toBeVisible();
  await page.getByRole('button', { name: 'Return to save slots' }).click();
  await expect(slot.getByText(fullName, { exact: true })).toBeVisible();
  await expect(slot.locator('[data-seal-state]')).toHaveAttribute('data-seal-state', 'confirmed', { timeout: 180_000 });
  await page.screenshot({ path: testInfo.outputPath('sepolia-verified.png') });
  await testInfo.attach('verified-sepolia-name', { body: fullName, contentType: 'text/plain' });
});
