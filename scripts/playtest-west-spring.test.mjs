import assert from 'node:assert/strict';
import test from 'node:test';
import { expect } from '@playwright/test';
import { chromium } from 'playwright';
import { playtestCaptureScript } from './playtest-west-spring.mjs';

test('reload preserves the timing tail when Chrome drops the old page binding', { timeout: 35_000 }, async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const origin = 'http://127.0.0.1:5219';
    const page = await browser.newPage();
    const events = [];
    await page.route(`${origin}/**`, route => route.fulfill({ contentType: 'text/html',
      body: '<section aria-label="Timing test world" data-graphics="ready"></section>' }));
    await page.exposeFunction('westSpringPlaytestEvent', event => {
      if (event.type !== 'pagehide') events.push(event);
    });
    await page.addInitScript({ content: playtestCaptureScript(origin) });
    await page.goto(origin);
    await page.keyboard.press('F8');
    const resume = () => events.find(event => event.type === 'resume');
    await expect.poll(resume).toMatchObject({ bucket: 'active' });
    const oldHint = () => events.findLast(event => event.type === 'hint' && event.epoch === resume().epoch);
    await expect.poll(async () => {
      await page.keyboard.press('F9');
      return oldHint()?.totals.active ?? 0;
    }, { timeout: 10_000 }).toBeGreaterThan(0);
    const reloadAt = await page.evaluate(() => performance.now());
    await page.reload();
    const tail = () => events.find(event => event.type === 'reload-tail');
    await expect.poll(tail).toMatchObject({ epoch: resume().epoch });
    assert.ok(tail().atMs >= reloadAt);
    assert.ok(tail().totals.active >= oldHint().totals.active);
    await page.keyboard.press('F9');
    const hint = () => events.find(event => event.type === 'hint' && event.epoch !== tail().epoch);
    await expect.poll(hint).toMatchObject({ bucket: 'paused', totals: { active: 0 } });
    await expect.poll(() => page.evaluate(() => sessionStorage.length)).toBe(0);
  } finally {
    await browser.close();
  }
});
