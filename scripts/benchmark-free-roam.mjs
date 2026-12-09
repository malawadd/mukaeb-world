import { chromium } from '@playwright/test';
import { applyEnvironment } from './windscar-environment-options.mjs';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4173');
if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
  throw new Error('Run the benchmark against a local browser-save build.');
}
const presets = process.argv.slice(3);
const loads = ['baseline', 'busy', 'dense', 'max'];
if (presets.some((preset) => !loads.includes(preset))) throw new Error(`Use a stress load from ${loads.join(', ')}.`);

const mode = process.env.MUKAEB_ROAM_RUN ?? 'comparison';
const quality = Number(process.env.MUKAEB_ROAM_QUALITY ?? 0);
if (!['comparison', 'stress sweep', 'endurance', 'fieldwork', 'vertical'].includes(mode) || ![0, 1, 2, 3].includes(quality)) throw new Error('Unknown benchmark route or quality level.');
const viewport = { width: Number(process.env.MUKAEB_ROAM_WIDTH ?? 1280), height: Number(process.env.MUKAEB_ROAM_HEIGHT ?? 800) };
const deviceScaleFactor = Number(process.env.MUKAEB_ROAM_DPR ?? 1);
const visual = {
  preset: process.env.MUKAEB_ROAM_APPEARANCE, time: process.env.MUKAEB_ROAM_TIME,
  lighting: process.env.MUKAEB_ROAM_LIGHTING, textures: process.env.MUKAEB_ROAM_TEXTURES, sky: process.env.MUKAEB_ROAM_SKY,
};
const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await page.addInitScript((experimental) => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify({
      version: 1, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender',
      faceStyleId: 'serious', eyeStyleId: 'sparkle', markingId: 'scar',
    }));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ experimental, muted: true }));
  }, quality);
  const route = origin.hash === '#/free-roam/district' ? origin : new URL('#/free-roam', origin);
  await page.goto(route.href);
  const world = page.getByRole('region', { name: 'Free Roam world' });
  const waitForView = () => page.locator('[data-graphics="ready"] canvas').waitFor({ timeout: 25_000 });
  await waitForView();
  if (Object.values(visual).some((value) => value !== undefined)) await applyEnvironment(page, visual);
  for (const view of ['2.5D', '3D Beta']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await waitForView();
  }
  await page.locator('summary[aria-label="Performance"]').click();
  await page.getByLabel('Benchmark route').selectOption(mode);
  const platform = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return { userAgent: navigator.userAgent, renderer, dpr: devicePixelRatio };
  });
  const environment = await world.getAttribute('data-environment');
  console.log(JSON.stringify({ viewport, mode, quality, ...(environment ? { environment } : {}), ...platform }));

  for (const preset of presets.length ? presets : loads) {
    const run = page.getByRole('button', { name: 'Run Comparison' });
    await waitForView();
    await page.getByLabel('Stress load').selectOption(preset);
    await run.click();
    const report = world.getByRole('region', { name: `${preset[0].toUpperCase()}${preset.slice(1)} comparison` });
    const result = report.getByText(/Comparison complete|Partial results kept\./);
    await result.waitFor({ timeout: mode === 'endurance' ? 475_000 : 255_000 });
    const complete = JSON.parse(await report.getAttribute('data-benchmark-report'));
    console.log(JSON.stringify(complete));
  }
} finally {
  await browser.close();
}
