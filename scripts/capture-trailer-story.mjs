import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { recordTrailerTake } from './trailer-canvas.mjs';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5363');
if (origin.hostname !== '127.0.0.1') throw new Error('Use the dedicated local trailer preview.');
const selected = new Set(process.argv.slice(3));
const takes = [
  { name: 'window', route: 'origin', start: .9, seconds: 3.4 },
  { name: 'first-breath', route: 'origin', start: 14.9, seconds: 4.6 },
  { name: 'cradle', route: 'origin', start: 19.1, seconds: 2.2 },
  { name: 'dad-arrives', route: 'origin', start: 31.42, seconds: 1.8 },
  { name: 'embrace', route: 'origin', start: 47.2, seconds: 3.8 },
  { name: 'grown', route: 'origin', start: 55.1, seconds: 3.4, flag: true },
  { name: 'sword-mentor', route: 'sword', start: .12, seconds: 4.5 },
  { name: 'sword-strike', route: 'sword', start: 0, seconds: 4.5, flag: true },
  { name: 'magic-mentor', route: 'magic', start: .12, seconds: 4.5 },
  { name: 'magic-cast', route: 'magic', start: 0, seconds: 4.5, flag: true },
];
if ([...selected].some((name) => !takes.some((take) => take.name === name))) throw new Error('Unknown story take.');
const output = resolve('.evidence/mukaeb-trailer/raw/story');
await mkdir(output, { recursive: true });
const software = process.env.MUKAEB_TRAILER_SOFTWARE === '1';
const browser = await chromium.launch({ channel: 'chrome', args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });

try {
  for (const { name, route, start, seconds, flag = false } of takes) {
    if (selected.size && !selected.has(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const api = route === 'origin' ? 'mukaebTrailerOrigin' : 'mukaebTrailerTraining';
    try {
      await page.goto(new URL(`/#/trailer/${route}`, origin).href);
      await page.waitForFunction((method) => typeof window[method] === 'function', api, { timeout: 30_000 });
      await recordTrailerTake(page, resolve(output, `${name}.mp4`), { start, seconds, api, flag });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
