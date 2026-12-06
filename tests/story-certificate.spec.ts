import { expect, test, type Page } from '@playwright/test';
import { fixtureStoryCertificatePolicy } from '../src/story/model';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const slot = (page: Page) => page.getByRole('article', { name: 'Slot 1' });
const opening = (page: Page) => page.locator('[data-origin-status]');
const certificate = (page: Page) => page.getByRole('dialog', { name: 'Birth certificate' });
const tutorials = (page: Page) => page.locator('[data-story-checkpoint="prologue-ready"]');

async function startStory(page: Page) {
  await page.goto('/#/story');
  await slot(page).getByRole('link', { name: 'New Game' }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
}

test('letters the baby name and stamps the certificate without leaving the embrace', async ({ page }, testInfo) => {
  await startStory(page);
  const scene = opening(page);
  const form = certificate(page);
  await expect(scene).toHaveAttribute('data-origin-status', 'ready', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Skip opening' }).click();
  await expect(form).toBeVisible();
  await expect(form).toContainText(/congratulations/i);
  await expect(scene).toHaveAttribute('data-origin-frame', '1272');
  await expect(scene).toHaveAttribute('data-origin-shot', 'embrace');

  await page.keyboard.press('Escape');
  await slot(page).getByRole('link', { name: 'Sign birth certificate' }).click();
  await expect(form.getByRole('heading', { name: 'Birth certificate', exact: true })).toBeFocused();
  await expect(scene).toHaveAttribute('data-origin-status', 'ready', { timeout: 20_000 });
  await expect(scene).toHaveAttribute('data-origin-frame', '1272');
  const name = form.getByLabel('Character name');
  const handwriting = form.locator('[data-certificate-name]');
  const parent = fixtureStoryCertificatePolicy.parent;
  await name.fill('Sable');
  await expect(handwriting).toBeVisible();
  await expect(handwriting).toHaveText('Sable');
  await form.getByText('Edit registry handle', { exact: true }).click();
  const handle = form.getByLabel('ENS handle');
  await expect(handle).toHaveValue(/^sable-\d{4}$/);
  const suffix = (await handle.inputValue()).slice(-4);
  await name.fill('Sable Fern');
  await expect(handwriting).toHaveText('Sable Fern');
  await expect(handle).toHaveValue(`sable-fern-${suffix}`);
  await expect(form.getByText(`sable-fern-${suffix}.${parent}`, { exact: true })).toBeVisible();
  await form.getByText('Edit registry handle', { exact: true }).click();
  await form.getByRole('button', { name: 'Sign birth certificate' }).click();
  await expect(form.getByRole('alert')).toHaveText('Read and accept the current terms before signing.');
  await expect(scene).toHaveAttribute('data-origin-frame', '1272');

  await form.getByText(`Terms of Service · Version ${fixtureStoryCertificatePolicy.termsVersion}`, { exact: true }).click();
  await expect(form.getByText(fixtureStoryCertificatePolicy.termsText)).toBeVisible();
  await form.getByRole('checkbox').check();
  await expect(form.getByRole('alert')).toHaveCount(0);
  await form.getByText(`Terms of Service · Version ${fixtureStoryCertificatePolicy.termsVersion}`, { exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('named-certificate.png'), animations: 'disabled' });
  const canvas = await scene.locator('canvas').elementHandle();
  await form.getByRole('button', { name: 'Sign birth certificate' }).click();
  const signed = form.locator(':scope > [data-certificate-signed]');
  await expect(signed).toBeVisible();
  await expect(signed).toContainText('Sable Fern');
  await expect(scene).toHaveAttribute('data-origin-shot', 'embrace');
  await page.screenshot({ path: testInfo.outputPath('signed-certificate.png'), animations: 'disabled' });
  await expect(form).toBeHidden();
  await expect(page.getByRole('status', { name: 'Signed birth certificate' })).toContainText('Local test seal');
  await expect(scene).toHaveAttribute('data-origin-shot', 'childhood');
  await expect(scene.getByText('A few years later', { exact: true })).toBeVisible();
  expect(await scene.locator('canvas').evaluate((current, previous) => current === previous, canvas)).toBe(true);
  await expect(tutorials(page).getByRole('heading', { name: 'Sword Training', exact: true })).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(tutorials(page).getByRole('heading', { name: 'Sword Training', exact: true })).toBeVisible();
});

test('reaches the same signing checkpoint through the graphics fallback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startStory(page);
  await expect(opening(page)).toHaveAttribute('data-origin-status', 'ready', { timeout: 20_000 });
  const lostContext = await opening(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) return false;
    extension.loseContext();
    return true;
  });
  expect(lostContext).toBe(true);
  await expect(opening(page)).toHaveAttribute('data-origin-status', 'unavailable', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Continue to birth certificate' }).click();
  const form = certificate(page);
  await expect(form).toBeVisible();
  await expect(opening(page)).toHaveAttribute('data-origin-frame', '1272');
  await form.getByLabel('Character name').fill('Cedar Brush');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Sign birth certificate' }).click();
  await page.getByRole('button', { name: 'Continue to prologue' }).click();
  await expect(tutorials(page).getByRole('heading', { name: 'Sword Training', exact: true })).toBeVisible();
});
