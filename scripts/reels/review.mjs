import { chromium } from '@playwright/test';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';
import { films } from './captions.mjs';

// Verify the staged files before handoff. Never enumerate the user's export folder.
const dir = resolve('.evidence/dungeons/reels');
const file = name => join(dir, name);
const browser = await chromium.launch({channel:'chrome'});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1480, height: 960 }, reducedMotion: 'reduce' });
  page.on('request', request => { if (!request.url().startsWith('file:')) errors.push(request.url()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.testCopy = t; } } });
  });
  await page.goto(pathToFileURL(file('index.html')).href);
  await page.evaluate(async () => {
    await Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())]);
  });
  assert.equal(await page.locator('article').count(), films.length);
  await page.screenshot({ path: file('gallery.png') });
  await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 5 * 216;
    c.height = 4 * 384;
    const ctx = c.getContext('2d', {alpha:false});
    ctx.fillStyle = '#132629';
    ctx.fillRect(0, 0, c.width, c.height);
    Array.from(document.images).forEach((img,i) => ctx.drawImage(img, i%5*216, Math.floor(i/5)*384, 216, 384));
    document.body.append(c);
  });
  await page.locator('body > canvas').screenshot({path:file('frames.jpg'),quality:94});
  await page.locator('body > canvas').evaluate(c => c.remove());
  const player = page.locator('dialog video');
  await page.getByRole('link', { name: /Watch launch reel/ }).click();
  assert.equal(await player.getAttribute('src'), 'launch.mp4');
  await page.locator('#close').click();
  for (const film of films) {
    const link = page.locator('article [data-open="' + film.slug + '"]');
    assert.equal(await link.getAttribute('href'), film.movie);
    await link.click();
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return !v.paused && v.readyState >= 2 && v.currentTime > .04;
    }, undefined, { timeout: 9000 });
    const metadata = await player.evaluate(el => [el.videoWidth, el.videoHeight, Math.round(el.duration)]);
    assert.deepEqual(metadata, [1080, 1920, film.duration]);
    await page.locator('dialog [data-copy]').click();
    assert.equal(await page.evaluate(() => window.testCopy), film.description);
    assert.equal(await page.locator('dialog [data-save]').getAttribute('href'), film.movie);
    assert.equal(await page.locator('dialog [data-cover]').getAttribute('href'), film.poster);
    if (film.slug === 'boss-nimbo') {
      await player.evaluate(el => { el.pause(); el.currentTime = .91; });
      await page.waitForFunction(() => !document.querySelector('video').seeking);
      await page.screenshot({ path: file('player.png') });
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').isVisible(), false);
  }
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(() => window.scrollTo(0,0));
  await page.screenshot({ path: file('mobile.png') });
  for (const group of ['Hand gear','Bosses','World','Combat','All']) {
    await page.locator('[data-filter="' + group + '"]').click();
    assert.equal(await page.locator('article:visible').count(), films.filter(f => group === 'All' || f.group === group).length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
  assert.deepEqual(errors, []);
  console.log('Offline gallery passed.', films.length, 'movies, file links, downloads, poster frames and captions checked.');
} finally { await browser.close(); }
