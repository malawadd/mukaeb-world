import assert from 'node:assert/strict';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

function countTime(totals, bucket, start, end, frame) {
  const elapsed = Math.max(0, end - start);
  if (bucket !== 'active') {
    totals[bucket] += elapsed;
    return;
  }
  const active = Math.min(elapsed, Math.max(0, frame + 100 - start));
  totals.active += active;
  totals.stall += elapsed - active;
}

function capturePage(count, origin) {
  if (window !== window.top || location.origin !== origin) return;
  const epoch = performance.timeOrigin;
  const reloadKey = 'codex:west-spring-playtest:reload-tail';
  const totals = { active: 0, paused: 0, unfocused: 0, graphics: 0, stall: 0 };
  let optedIn = false, finished = false, frame = performance.now(), cursor = frame;
  let bucket = 'paused', lastMilestone = '', lastMarks = null, lastHeartbeat = 0;
  let observation;
  const world = () => document.querySelector('[data-graphics]');

  function update() {
    const now = performance.now();
    count(totals, bucket, cursor, now, frame);
    cursor = now;
    bucket = !optedIn ? 'paused' : document.hidden || !document.hasFocus() ? 'unfocused'
      : world()?.getAttribute('data-graphics') === 'ready' ? 'active' : 'graphics';
    return now;
  }

  function snapshot(type, details = {}) {
    return { type, epoch, atMs: cursor, totals: { ...totals }, bucket, ...details };
  }

  function send(type, details) {
    void window.westSpringPlaytestEvent(snapshot(type, details)).catch(() => {});
  }

  function recoverReloadTail() {
    try {
      const stored = sessionStorage.getItem(reloadKey);
      if (!stored) return;
      const tail = JSON.parse(stored);
      if (tail.type !== 'pagehide' || tail.epoch === epoch) return;
      void window.westSpringPlaytestEvent({ ...tail, type: 'reload-tail' }).then(() => {
        if (sessionStorage.getItem(reloadKey) === stored) sessionStorage.removeItem(reloadKey);
      }).catch(() => {});
    } catch { /* A blocked or unavailable session store leaves the live events in place. */ }
  }

  function observe() {
    const node = world();
    const data = node?.dataset;
    const scene = { label: node?.getAttribute('aria-label') ?? null, route: location.hash,
      graphics: data?.graphics ?? null, quest: data?.quest ?? null,
      phase: data?.phase ?? data?.questStage ?? null, marks: data?.marks ? Number(data.marks) : null };
    const key = JSON.stringify(scene);
    if (key === lastMilestone) return;
    lastMilestone = key;
    send('milestone', { scene });
    if (Number.isFinite(scene.marks)) {
      if (lastMarks !== null && scene.marks > lastMarks) {
        const notice = node.querySelector('[role="status"]')?.textContent?.trim() ?? null;
        send('receipt', { scene, previousMarks: lastMarks, notice });
      }
      lastMarks = scene.marks;
    }
  }

  function refresh() {
    if (finished) return;
    const previous = bucket;
    update();
    if (bucket !== previous) send('gate');
    observe();
  }

  function questSave() {
    try {
      const entries = Object.keys(localStorage).filter(name => name.startsWith('mukaeb-west-spring-charter-v1:'));
      return { cookies: [], origins: [{ origin: location.origin,
        localStorage: entries.map(name => ({ name, value: localStorage.getItem(name) })) }] };
    } catch {
      return null;
    }
  }

  function finish(reason) {
    if (finished) return;
    refresh();
    finished = true;
    observation?.disconnect();
    clearInterval(interval);
    send('finish', { reason, save: questSave() });
  }

  window.addEventListener('keydown', event => {
    if (!['F8', 'F9', 'F10'].includes(event.code) || event.repeat || !event.isTrusted) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (finished) return;
    if (event.code === 'F10') { finish('F10'); return; }
    refresh();
    if (event.code === 'F9') { send('hint'); return; }
    optedIn = !optedIn;
    update();
    send(optedIn ? 'resume' : 'pause');
  }, true);

  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  window.addEventListener('blur', refresh);
  window.addEventListener('pagehide', () => {
    if (finished) return;
    refresh();
    const tail = snapshot('pagehide');
    // Chrome can retire the sending document before its exposed binding reaches Node.
    try { sessionStorage.setItem(reloadKey, JSON.stringify(tail)); } catch { /* Keep the live event. */ }
    void window.westSpringPlaytestEvent(tail).catch(() => {});
  });
  window.addEventListener('DOMContentLoaded', () => {
    observation = new MutationObserver(refresh);
    observation.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['data-graphics', 'data-quest', 'data-quest-stage', 'data-phase', 'data-marks'] });
    refresh();
  });

  function sample() {
    if (finished) return;
    const previous = bucket;
    const now = update();
    frame = now;
    if (bucket !== previous) send('gate');
    if (now - lastHeartbeat >= 2_000) {
      lastHeartbeat = now;
      send('heartbeat');
    }
    requestAnimationFrame(sample);
  }
  const interval = setInterval(refresh, 1_000);
  window.westSpringPlaytestFinish = finish;
  recoverReloadTail();
  send('page');
  requestAnimationFrame(sample);
}

export function playtestCaptureScript(origin) {
  return `(${capturePage.toString()})(${countTime.toString()}, ${JSON.stringify(origin)})`;
}

function selfTest() {
  const totals = { active: 0, paused: 0, unfocused: 0, graphics: 0, stall: 0 };
  countTime(totals, 'paused', 0, 200, 100);
  countTime(totals, 'active', 200, 253, 200);
  countTime(totals, 'active', 253, 440, 200);
  countTime(totals, 'active', 440, 480, 440);
  countTime(totals, 'unfocused', 480, 600, 450);
  countTime(totals, 'graphics', 600, 650, 525);
  assert.deepEqual(totals, { active: 140, paused: 200, unfocused: 120, graphics: 50, stall: 140 });
  assert.equal(Object.values(totals).reduce((sum, value) => sum + value, 0), 650);
  console.log('West Spring timing smoke passed.');
}

async function run({ url, headless, seconds }) {
  const origin = new URL(url ?? 'http://127.0.0.1:5272');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) || !['http:', 'https:'].includes(origin.protocol) ||
    origin.username || origin.password) throw new Error('Use a local HTTP preview URL.');
  if (seconds !== undefined && (!headless || !Number.isFinite(Number(seconds)) || Number(seconds) <= 0)) {
    throw new Error('--seconds requires --headless and a positive duration.');
  }
  if (!origin.hash) origin.hash = '/west-spring';
  const started = performance.now();
  const folder = resolve('.evidence/west-spring-expeditions', `active-play-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  const log = join(folder, 'playtest.jsonl');
  const viewport = { width: 1280, height: 800 };
  await mkdir(folder, { recursive: true });
  let pending = Promise.resolve();
  const append = record => {
    const line = JSON.stringify({ wallMs: performance.now() - started, ...record }) + '\n';
    pending = pending.then(() => appendFile(log, line));
    return pending;
  };
  const segments = new Map();
  const stopped = Promise.withResolvers();
  let reason, exactSave, timer, context, page;
  const stop = value => {
    if (reason) return;
    reason = value;
    stopped.resolve();
  };
  const interrupt = () => stop('interrupt');
  process.once('SIGINT', interrupt);
  const browser = await chromium.launch({ channel: 'chrome', headless: Boolean(headless) });
  try {
    await append({ type: 'run', url: origin.href, headless: Boolean(headless), stallAfterMs: 100 });
    context = await browser.newContext({ viewport, recordVideo: { dir: folder, size: viewport } });
    page = await context.newPage();
    const video = page.video();
    page.once('close', () => stop('window-closed'));
    browser.once('disconnected', () => stop('browser-disconnected'));
    await page.exposeFunction('westSpringPlaytestEvent', ({ save, ...event }) => {
      const previous = segments.get(event.epoch);
      if (!previous || event.atMs >= previous.atMs) segments.set(event.epoch, event);
      const written = append(event).catch(error => { stop('log-error'); throw error; });
      if (event.type === 'finish') { exactSave = save; stop(event.reason); }
      return written;
    });
    await page.addInitScript({ content: playtestCaptureScript(origin.origin) });
    console.log(`West Spring playtest evidence: ${folder}`);
    console.log('F8 starts or pauses timing. F9 marks a hint. F10 saves and finishes.');
    await page.goto(origin.href, { waitUntil: 'domcontentloaded', timeout: 40_000 });
    if (seconds !== undefined) {
      timer = setTimeout(async () => {
        try { await page.evaluate(() => window.westSpringPlaytestFinish('headless-timeout')); }
        catch { stop('headless-timeout'); }
      }, Number(seconds) * 1_000);
    }
    await stopped.promise;
    if (reason === 'interrupt' && !page.isClosed()) {
      const storage = await context.storageState().catch(() => null);
      if (storage) exactSave = { cookies: [], origins: storage.origins.filter(entry => entry.origin === origin.origin)
        .map(entry => ({ origin: entry.origin, localStorage: entry.localStorage.filter(item =>
          item.name.startsWith('mukaeb-west-spring-charter-v1:')) })) };
    }
    if (exactSave) await writeFile(join(folder, 'end-quest-save.json'), JSON.stringify(exactSave, null, 2));
    await context.close();
    if (video) await video.saveAs(join(folder, 'playtest.webm'));
    if (video) await video.delete();
  } finally {
    clearTimeout(timer);
    process.removeListener('SIGINT', interrupt);
    await browser.close();
    const totals = { active: 0, paused: 0, unfocused: 0, graphics: 0, stall: 0 };
    for (const segment of segments.values()) {
      for (const key of Object.keys(totals)) totals[key] += segment.totals[key];
    }
    await append({ type: 'summary', reason: reason ?? 'failed', totals, segments: segments.size,
      questSave: Boolean(exactSave) });
    console.log(`Active ${(totals.active / 1_000).toFixed(2)} s. Final log: ${log}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { url: { type: 'string' }, headless: { type: 'boolean' },
    seconds: { type: 'string' }, 'self-test': { type: 'boolean' } } });
  if (values['self-test']) selfTest();
  else await run(values);
}
