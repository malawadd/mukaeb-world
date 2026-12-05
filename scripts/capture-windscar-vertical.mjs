import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { applyEnvironment } from './windscar-environment-options.mjs';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5252');
if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Use a local browser-save preview.');
const pass = process.argv[3] ?? 'before';
if (!['before', 'after'].includes(pass)) throw new Error('Use before or after for the capture pass.');
const output = resolve(process.argv[4] ?? `docs/windscar-vertical-basin-evidence/${pass}`);
const extras = process.env.MUKAEB_CAPTURE_VERTICAL_EXTRAS === '1';
const viewport = { width: 1280, height: 800 };
const deviceScaleFactor = 1;
const look = { preset: 'sunlit', time: 'noon' };
const samples = [];

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor, reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('mukaeb-world:appearance:v1', JSON.stringify({
      version: 1, outfitId: 'traveler', paletteId: 'indigo', skinToneId: 'lavender',
      faceStyleId: 'serious', eyeStyleId: 'sparkle', markingId: 'scar',
    }));
    localStorage.setItem('mukaeb-world:windscar-preferences:v1', JSON.stringify({ muted: true, reduced: true }));
  });
  const world = page.getByRole('region', { name: 'Free Roam world' });
  const keys = { x: ['ArrowLeft', 'ArrowRight'], y: ['KeyC', 'Space'], z: ['ArrowUp', 'ArrowDown'] };
  const value = (attribute) => world.getAttribute(`data-${attribute}`);
  const position = async (axis) => Number(await value(`player-${axis}`));
  const wait = (attribute, expected) => page.waitForFunction(({ attribute, expected }) =>
    document.querySelector('[aria-label="Free Roam world"]')?.getAttribute(`data-${attribute}`) === expected,
  { attribute, expected }, { timeout: 20_000 });

  async function move(axis, target, tolerance = .45) {
    const from = await position(axis);
    const direction = Math.sign(target - from);
    if (Math.abs(target - from) <= tolerance) return;
    const key = keys[axis][Number(direction > 0)];
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({ name, target, direction, tolerance }) => {
        const at = document.querySelector('[aria-label="Free Roam world"]')?.getAttribute(name);
        return at != null && direction * (target - Number(at)) <= tolerance;
      }, { name: `data-player-${axis}`, target, direction, tolerance }, { timeout: 18_000 });
    } finally {
      await page.keyboard.up(key);
    }
  }

  async function selectView(label) {
    const button = page.getByRole('button', { name: label, exact: true });
    if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
    await wait('graphics', 'ready');
    await wait('environment', 'sunlit:sunlit:sunlit:noon');
  }

  async function launch() {
    await page.getByRole('button', { name: 'Fly', exact: true }).click();
    await wait('ride', 'flight');
  }

  async function land() {
    await page.keyboard.down('KeyC');
    try { await wait('ride', 'foot'); } finally { await page.keyboard.up('KeyC'); }
  }

  async function record(name, view) {
    await page.evaluate(async () => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      await new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));
    });
    const data = {
      scene: name, view, x: await position('x'), y: await position('y'), z: await position('z'),
      yaw: Number(await value('camera-yaw')), pitch: Number(await value('camera-pitch')),
      zoom: Number(await value('camera-zoom')), ride: await value('ride'),
      image: `${name}-${view}.png`,
    };
    await page.screenshot({ path: resolve(output, data.image) });
    samples.push(data);
    console.log(JSON.stringify(data));
  }

  async function paired(name, configure = async () => {}) {
    for (const [label, view] of [['3D Beta', '3d'], ['2.5D', '25d']]) {
      await selectView(label);
      await page.keyboard.press('Home');
      await wait('camera-zoom', '1.000');
      await configure(view);
      await record(name, view);
    }
    await selectView('3D Beta');
    await page.keyboard.press('Home');
    await wait('camera-pitch', '0.530');
    await wait('camera-zoom', '1.000');
  }

  await page.goto(new URL('#/free-roam', origin).href);
  await wait('graphics', 'ready');
  await applyEnvironment(page, look);
  await page.evaluate(() => document.activeElement?.blur());

  await paired('court-ground');
  await launch();
  await move('y', 18, .18);
  await paired('court-flight-18');

  if (extras && pass === 'after') {
    await move('x', -24);
    await move('z', 3);
    await land();
    await paired('court-east-roof');
    await launch();
  }

  await move('y', 60, .18);
  await move('x', 17);
  await move('z', -18);
  await paired('basin-high-steep', async (view) => {
    if (view === '3d') {
      for (let i = 0; i < 8; i++) await page.keyboard.press('PageUp');
      await wait('camera-pitch', '1.020');
    }
    for (let i = 0; i < 8; i++) await page.keyboard.press('Minus');
    await wait('camera-zoom', view === '3d' ? '1.750' : '1.720');
  });

  await move('x', 37);
  await move('z', -28);
  await move('y', 18, .18);
  await paired('crossing-flight-18');

  if (extras && pass === 'after') {
    await move('x', 25.8);
    await move('z', -30.8);
    await land();
    await move('z', -35.7);
    await paired('canyon-below-deck', async (view) => {
      if (view !== '3d') return;
      for (let i = 0; i < 4; i++) await page.keyboard.press('PageDown');
      await wait('camera-pitch', '0.230');
    });
    await move('z', -30.8);
    await launch();
    await move('y', 22, .25);
    await move('x', 23);
    await move('z', -35.7, .15);
    await land();
    await paired('canyon-bridge-deck');
    await launch();
    await move('y', 67, .2);
    await move('x', 140);
    await move('z', -148);
    await land();
    await paired('ridge-high-perch');
  }
} finally {
  await browser.close();
  await writeFile(resolve(output, 'poses.json'), JSON.stringify({ pass, viewport, deviceScaleFactor, look, samples }, null, 2) + '\n');
}
