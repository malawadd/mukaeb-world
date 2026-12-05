import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { applyEnvironment, environmentStyles } from './windscar-environment-options.mjs';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4173');
if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Use a local browser-save preview.');
const environment = process.env.MUKAEB_ROAM_CAPTURE_ENVIRONMENT;
if (environment && !['baseline', 'matrix'].includes(environment)) throw new Error('Use baseline or matrix for environment captures.');
const evidence = environment
  ? `docs/windscar-environment-evidence/${environment === 'baseline' ? 'before' : 'after'}`
  : 'docs/windscar-evidence/after';
const output = resolve(process.argv[3] ?? evidence);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
try {
  const viewport = { width: Number(process.env.MUKAEB_ROAM_WIDTH ?? 1280), height: Number(process.env.MUKAEB_ROAM_HEIGHT ?? 800) };
  const extras = process.env.MUKAEB_ROAM_CAPTURE_EXTRAS === '1';
  const page = await browser.newPage({ viewport, deviceScaleFactor: Number(process.env.MUKAEB_ROAM_DPR ?? 1), reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify({
    version: 1, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender', faceStyleId: 'serious', eyeStyleId: 'sparkle', markingId: 'scar',
  })));
  const world = page.getByRole('region', { name: 'Free Roam world' });
  const waitAttribute = (attribute, value) => page.waitForFunction(({ attribute, value }) => (
    document.querySelector(`[${attribute}]`)?.getAttribute(attribute) === value
  ), { attribute, value }, { timeout: 18_000 });
  const position = async (axis) => Number(await world.getAttribute(`data-player-${axis}`));
  const keyFor = { x: ['ArrowLeft', 'ArrowRight'], y: ['KeyC', 'Space'], z: ['ArrowUp', 'ArrowDown'] };
  async function go(axis, limit, tolerance = .45) {
    const sign = Math.sign(limit - await position(axis));
    if (Math.abs(limit - await position(axis)) <= tolerance) return;
    const key = keyFor[axis][Number(sign > 0)];
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({ attribute, limit, sign, tolerance }) => {
        const raw = document.querySelector(`[${attribute}]`)?.getAttribute(attribute);
        return raw != null && sign * (limit - Number(raw)) <= tolerance;
      }, { attribute: `data-player-${axis}`, limit, sign, tolerance }, { timeout: 22_000 });
    } finally { await page.keyboard.up(key); }
  }
  async function land() {
    await page.keyboard.down('KeyC');
    try { await waitAttribute('data-ride', 'foot'); }
    finally { await page.keyboard.up('KeyC'); }
  }
  async function capture(name) {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.screenshot({ path: resolve(output, `${name}.png`) });
    console.log(`${name}: ${await position('x')}, ${await position('y')}, ${await position('z')}`);
  }

  async function selectView(label) {
    const button = page.getByRole('button', { name: label, exact: true });
    if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
    await waitAttribute('data-graphics', 'ready');
  }

  async function environmentPhotos(scene, examples = false) {
    for (const [label, view] of [['3D Beta', '3d'], ['2.5D', '25d']]) {
      await selectView(label);
      if (environment === 'baseline') {
        await capture(`${scene}-classic-live-${view}`);
        continue;
      }
      await applyEnvironment(page, { preset: 'classic', time: 'live' });
      await capture(`${scene}-classic-live-${view}`);
      for (const preset of environmentStyles) {
        await applyEnvironment(page, { preset, time: 'noon' });
        await capture(`${scene}-${preset}-noon-${view}`);
      }
      if (examples) {
        await applyEnvironment(page, { preset: 'honey', time: 'night' });
        await capture(`${scene}-honey-night-${view}`);
        await applyEnvironment(page, { preset: 'custom', time: 'sunset', lighting: 'sunlit', textures: 'honey', sky: 'saltglass' });
        await capture(`${scene}-custom-sunset-${view}`);
      }
    }
    await selectView('3D Beta');
  }

  async function captureEnvironment() {
    await environmentPhotos('caravan-court', true);
    await page.keyboard.press('KeyF');
    await waitAttribute('data-ride', 'flight');
    await go('y', 23);
    await go('x', 43, .65);
    await go('z', -46.1, .55);
    await land();
    await go('z', -48.85);
    await page.keyboard.press('KeyE');
    await waitAttribute('data-zone', 'cistern');
    await environmentPhotos('amber-cistern');
    await go('z', 18.5);
    await page.keyboard.press('KeyE');
    await waitAttribute('data-zone', 'basin');
    await go('z', -45.5);
    await page.keyboard.press('KeyF');
    await waitAttribute('data-ride', 'flight');
    await go('y', 46, .55);
    await go('x', 118, .75);
    await go('z', -123, .75);
    for (let i = 0; i < 26; i++) await page.keyboard.press('KeyR');
    for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown');
    await environmentPhotos('ridge-to-glasswind');
  }

  async function captureOriginalBasin() {
    await capture('caravan-court');
    if (extras) {
      await selectView('2.5D');
      await capture('caravan-court-overhead');
      await selectView('3D Beta');
    }

    await page.keyboard.press('KeyF');
    await waitAttribute('data-ride', 'flight');
    await go('y', 28);
    await go('x', 43, .65);
    await go('z', -46.1, .65);
    await capture('flight');
    if (extras) {
      await go('z', -27.4, .6);
      await go('x', 37, .55);
      await go('y', 12.5, .6);
      for (let i = 0; i < 5; i++) await page.keyboard.press('PageDown');
      await capture('amber-cistern-exterior');
      await page.keyboard.press('Home');
      await go('y', 28);
      await go('x', 43, .55);
      await go('z', -46.1, .65);
    }
    await land();
    await capture('canyon-approach');
    await go('z', -48.85);
    await page.keyboard.press('KeyE');
    await waitAttribute('data-zone', 'cistern');
    await capture('amber-cistern');
    await go('z', 18.5);
    await page.keyboard.press('KeyE');
    await waitAttribute('data-zone', 'basin');
    await go('z', -45.5);
    await page.keyboard.press('KeyF');
    await waitAttribute('data-ride', 'flight');
    await go('y', 48);
    await go('x', 68, .8);
    await go('z', -100, .8);
    await land();
    await capture('windscar-ridge');
    if (extras) {
      await page.keyboard.press('KeyF');
      await waitAttribute('data-ride', 'flight');
      await go('y', 53, .6);
      await go('x', 94, .8);
      await go('z', -109, .8);
      for (let i = 0; i < 10; i++) await page.keyboard.press('KeyQ');
      for (let i = 0; i < 4; i++) await page.keyboard.press('PageDown');
      await capture('windscar-ridge-destination');
    }
  }

  await page.goto(new URL('#/free-roam', origin).href);
  await waitAttribute('data-graphics', 'ready');
  if (environment) await captureEnvironment();
  else await captureOriginalBasin();
} finally { await browser.close(); }
