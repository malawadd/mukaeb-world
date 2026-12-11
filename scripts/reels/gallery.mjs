import { writeFile, readFile, mkdir, copyFile, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve, join } from 'node:path';
import { films } from './captions.mjs';

const run = promisify(execFile);
const work = resolve('.evidence/dungeons/reels');
const destination = resolve('.social-exports/keepers');
const categories = ['All', 'Bosses', 'Hand gear', 'Combat', 'World'];
const assets = {
  'assets/skyline.webp': 'src/dungeons/keeper-skyline.webp',
};
for (const font of ['fraunces', 'space-grotesk']) {
  const dir = 'node_modules/@fontsource-variable/' + font;
  assets['assets/' + font + '.woff2'] = dir + '/files/' + font + '-latin-wght-normal.woff2';
  assets['assets/' + font + '-license.txt'] = dir + '/LICENSE';
}
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function tabs(group) {
  const count = films.filter(f => group === 'All' || f.group === group).length;
  return `<button type="button" data-filter="${group}" data-count="${count}" aria-pressed="${group === 'All'}">${group}<small>${count}</small></button>`;
}
function card(film) {
  return `<article data-group="${film.group}">
  <a class="tile" href="${film.movie}" data-open="${film.slug}" aria-label="Play ${esc(film.title)}">
    <span class="frame"><img src="${film.poster}" alt=""><span class="play"></span><b>0:${film.duration}</b></span>
    <h3>${esc(film.title)}</h3></a>
  <p>${esc(film.sub)}</p>
  <div class="actions"><a download href="${film.movie}">Save MP4 ↓</a><button data-copy="${film.slug}">Copy caption</button></div>
</article>`;
}
const [styles, viewer] = await Promise.all(['gallery.css','viewer.js'].map(name => readFile(new URL(name,import.meta.url),'utf8')));
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The seven keepers · Mukaeb World</title><style>${styles}</style></head><body>
<header><div class="wrap">
  <p class="tag">✦ &nbsp; Mukaeb World</p>
  <h1>The seven keepers</h1>
  <p>Meet Windscar’s guardians, see their magic in motion and discover the gear each one leaves behind.</p>
  <a href="launch.mp4" class="launch" data-open="launch"><span aria-hidden="true">▶</span> Watch launch reel <small>0:30</small></a>
</div></header>
<div class="wrap"><nav aria-label="Reel collection">${categories.map(tabs).join('')}<span>1080 × 1920 &nbsp; / &nbsp; 30 fps &nbsp; / &nbsp; Stereo</span></nav>
<main>${films.map(card).join('\n')}</main></div>
<dialog aria-labelledby="current"><button type="button" id="close" aria-label="Close player">×</button>
<div class="viewer"><video controls playsinline></video>
<aside><p class="tag"></p><h2 id="current"></h2>
<textarea readonly rows="9" id="caption" aria-label="Instagram caption"></textarea>
<div class="actions"><a download data-save>Save MP4 ↓</a><a download data-cover>Cover ↓</a><button data-copy>Copy caption</button></div>
</aside></div></dialog>
<div id="status" role="status"></div>
<script id="films" type="application/json">${JSON.stringify(films).replaceAll('<','\\u003c')}</script>
<script>${viewer}</script></body></html>`;

await Promise.all([work, destination].flatMap(folder =>
  ['assets', 'covers'].map(sub => mkdir(join(folder, sub), { recursive: true }))));
await Promise.all(Object.entries(assets).map(([file, src]) => copyFile(src, join(work, file))));
const details = [];
for (const film of films) {
  const video = join(work, film.movie);
  const size = (await stat(video)).size;
  await run('ffmpeg', ['-v','error','-y','-ss',String(film.time),'-i',video,'-frames:v','1',
    '-q:v','2',join(work, film.poster)], { windowsHide: true });
  details.push({ ...film, bytes: size, resolution: '1080 × 1920', fps: 30, audio: '48 kHz AAC stereo' });
}
await Promise.all([
  writeFile(join(work,'index.html'), html),
  writeFile(join(work,'reels.json'), JSON.stringify(details, null, 2)),
  writeFile(join(work,'captions.txt'), films.map(f => f.movie + '\n' + f.description).join('\n\n──────────\n\n')),
]);
const bundle = ['index.html','reels.json','captions.txt',...Object.keys(assets),...films.map(f => f.poster)];
await Promise.all(bundle.map(file => copyFile(join(work,file), join(destination,file))));
console.log(details.length, 'individual videos with posters, offline playback and captions');
