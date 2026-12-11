import { chromium } from '@playwright/test';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve, join } from 'node:path';
import { list } from './list.mjs';
import { score } from './music.mjs';

const run = promisify(execFile);
const origin = new URL(process.env.MUKAEB_TEST_ORIGIN || 'http://127.0.0.1:5247/');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) throw new Error('Use the local Vite server.');
const temp = resolve('.evidence/dungeons/reels'), dest = resolve('.social-exports/keepers');
const preview = process.argv.includes('--proof');
const chosen = process.argv.slice(2).filter(a => !a.startsWith('--'));
const jobs = list.filter(r => !chosen.length || chosen.includes(r.slug) || chosen.includes(r.kind));
if (!jobs.length) throw new Error('Specify a reel slug, group or omit to render the whole collection.');
await mkdir(temp, { recursive: true });
if (!preview) await mkdir(dest, { recursive: true });
const times = {
  gear: [.2, 1.4, 2.9, 4.9, 8.6, 9],
  boss: [.7, 1.6, 4.1, 4.9, 7.3, 9.1, 12, 13.7, 14.9],
  launch: [.1, 1, 2.5, 4, 5.4, 8.5, 11, 17.4, 23.5, 29.3],
  motion: [1, 3, 5, 7, 9, 11], vfx: [1, 3, 5, 7, 9, 11],
  combos: [.5, 3, 5, 7, 8.5, 11, 13, 15, 17, 19],
  textures: Array.from({length:20}, (_, i) => i + .5),
};

async function save(reel, frames) {
  const file = join(temp, reel.slug);
  await Promise.all([writeFile(file + '.h264', Buffer.from(frames, 'base64')), writeFile(file + '.pcm', score(reel))]);
  await run('ffmpeg', ['-v','error','-y','-fflags','+genpts','-r','30','-f','h264','-i',file + '.h264',
    '-f','s16le','-ar','48000','-ac','2','-i',file + '.pcm','-c:v','copy','-c:a','aac','-b:a','192k',
    '-movflags','+faststart','-metadata','title=Mukaeb World — ' + reel.slug, file + '.mp4'], { windowsHide: true });
  const [{ stdout }] = await Promise.all([
    run('ffprobe', ['-v','error','-show_streams','-of','json',file + '.mp4'], { windowsHide: true }),
    run('ffmpeg', ['-v','error','-xerror','-i',file + '.mp4','-f','null','-'], { windowsHide: true }),
  ]);
  const [video, audio] = JSON.parse(stdout).streams;
  if (video.width !== 1080 || video.height !== 1920 || video.pix_fmt !== 'yuv420p' ||
      video.codec_name !== 'h264' || video.r_frame_rate !== '30/1' || +video.nb_frames !== reel.duration * 30 ||
      Math.abs(+video.duration - reel.duration) > .05 || audio.codec_name !== 'aac' || audio.channels !== 2 ||
      Math.abs(+audio.duration - reel.duration) > .05) throw new Error('Failed delivery check ' + stdout);
  await writeFile(file + '.json', stdout);
  await copyFile(file + '.mp4', join(dest, reel.slug + '.mp4'));
}

async function proof(slug, samples) {
  const folder = join(temp, slug);
  await mkdir(folder, { recursive: true });
  await Promise.all(samples.map((sample, i) => writeFile(join(folder, i + '.jpg'), Buffer.from(sample, 'base64'))));
  const cols = samples.length === 20 ? 5 : samples.length === 10 ? 5 : 3;
  await run('ffmpeg', ['-v','error','-y','-i',join(folder, '%d.jpg'),'-vf',
    'scale=270:480,tile=' + cols + 'x' + Math.ceil(samples.length / cols),'-frames:v','1',
    '-q:v','2', join(temp, slug + '.jpg')], { windowsHide: true });
}

const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER || 'chrome' });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', e => console.error(e.message));
  page.on('console', m => { if (/GL_|THREE|shader error/i.test(m.text())) console.warn(m.text().slice(0,200)); });
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(origin.href);
  const pending = [];
  for (const reel of jobs) {
    const started = Date.now();
    const result = await page.evaluate(async args => {
      const { render } = await import('/scripts/reels/browser.mjs');
      return render(...args);
    }, [reel, preview, times[reel.kind]]);
    console.log(reel.slug, 'rendered', (Date.now() - started) / 1000, 's');
    pending.push(Promise.all([proof(reel.slug, result.samples), preview ? null : save(reel, result.bytes)])
      .then(() => console.log(reel.slug, preview ? 'proof' : 'verified'))
      .catch(error => { console.error(reel.slug, error); process.exitCode = 1; }));
    if (pending.length >= 2) await pending.shift();
  }
  await Promise.all(pending);
} finally { await browser.close(); }
