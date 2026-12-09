import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, open as openFile, rename, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:5363');
if (origin.hostname !== '127.0.0.1') throw new Error('Use the local trailer preview.');
const selected = process.argv.slice(3);
const hud = process.env.MUKAEB_WORLD_HUD === '1';
const review = process.env.MUKAEB_WORLD_REVIEW === '1' ? '-review' : '';
const output = resolve(`.evidence/mukaeb-trailer/raw/${hud ? 'world-hud' : 'world'}${review}`);
const startAt = Number(process.env.MUKAEB_WORLD_START ?? 0);
const endAt = Number(process.env.MUKAEB_WORLD_END ?? Infinity);
if (!(startAt >= 0 && endAt > startAt)) throw new Error('Set a non-negative start and a later end for the take.');
const stills = process.env.MUKAEB_WORLD_STILLS === '1';
const fps = 30;
await mkdir(output, { recursive: true });

async function encode(input, path) {
  const ffmpeg = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-filter_threads', '1', '-threads', '1', '-f', 'image2pipe', '-framerate', String(fps),
    '-vcodec', 'mjpeg', '-i', input, '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency',
    '-threads', '1', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path,
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
  const [code] = await once(ffmpeg, 'exit');
  if (code !== 0) throw new Error(`Encoding ${path} failed with status ${code}`);
}

const args = process.env.MUKAEB_WORLD_SOFTWARE === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
async function openTake(id) {
  const browser = await chromium.launch({ channel: 'chrome', args });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    page.on('pageerror', (error) => console.error(error));
    page.on('console', (message) => { if (message.type() === 'error') console.error(message.text()); });
    await page.goto(new URL(`/?shot=${encodeURIComponent(id)}&hud=${hud ? '1' : '0'}#/trailer/world`, origin).href);
    await page.locator('[data-trailer-world="ready"]').waitFor({ state: 'visible', timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    const cdp = hud ? await page.context().newCDPSession(page) : undefined;
    return { browser, page, cdp };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

async function readFrame(page, index, includeImage) {
  const timer = new AbortController();
  try {
    return await Promise.race([
      page.evaluate((read) => window.mukaebTrailerWorld.frame(read), includeImage),
      delay(15_000, undefined, { signal: timer.signal, ref: false }).then(() => { throw new Error(`Frame ${index} stalled`); }),
    ]);
  } finally { timer.abort(); }
}

async function capture({ browser, page, cdp }, { id, duration }) {
  const start = Math.round(startAt * fps);
  const count = Math.round(Math.min(duration, endAt) * fps);
  if (start >= count) throw new Error('The requested range starts past the end of the take.');
  const destination = resolve(output, `${id}.mp4`);
  const temporary = resolve(output, `${id}.partial.mp4`);
  const images = resolve(output, `${id}.mjpeg`);
  try {
    const marks = new Set([start, start + Math.floor((count - start) * .26), start + Math.floor((count - start) * .52),
      start + Math.floor((count - start) * .78), count - 1]);
    const file = stills ? undefined : await openFile(images, 'w');
    console.log(`Capturing ${id} (${duration}s)`);
    try {
      for (let index = 0; index < count; index++) {
        const includeImage = index >= start && (!stills || marks.has(index));
        if (hud && id === 'caravan' && (index === 0 || index === 78)) {
          await page.getByText('Controls & landmarks', { exact: true }).click();
        }
        if (hud && id === 'hound-approach' && (index === 63 || index === 132)) {
          await page.getByLabel(/^Choose spell,/).click();
        }
        const { frame, jpeg } = await readFrame(page, index, includeImage && !hud);
        if (frame !== index) throw new Error(`Expected frame ${index}, received ${frame}`);
        if (!includeImage) continue;
        const data = cdp ? (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 })).data : jpeg;
        if (!data) throw new Error(`No image for frame ${index}`);
        const image = Buffer.from(data, 'base64');
        if (image.length < 12_000) throw new Error(`Canvas readback failed at frame ${index} (${image.length} bytes)`);
        if (marks.has(index)) await writeFile(resolve(output, `${id}-${index}.jpg`), image);
        if (file) await file.writeFile(image);
      }
    } finally { await file?.close(); }
    const evidence = await page.evaluate(() => window.mukaebTrailerWorld.evidence());
    await writeFile(resolve(output, `${id}.json`), JSON.stringify({ ...evidence, footage: { start, end: count, hud } }, null, 2) + '\n');
  } finally {
    await browser.close();
  }
  if (!stills) {
    await encode(images, temporary);
    await rename(temporary, destination);
    await unlink(images);
  }
  console.log(stills ? `${id} stills complete` : destination);
}

const first = selected[0] ?? 'caravan';
const initial = await openTake(first);
const available = await initial.page.evaluate(() => window.mukaebTrailerWorld.shots());
const takes = (selected.length ? selected : available.map(({ id }) => id)).map((id) => available.find((shot) => shot.id === id));
if (takes.some((shot) => !shot)) {
  await initial.browser.close();
  throw new Error(`Available takes are ${available.map(({ id }) => id).join(', ')}`);
}
for (const [index, shot] of takes.entries()) await capture(index === 0 ? initial : await openTake(shot.id), shot);
