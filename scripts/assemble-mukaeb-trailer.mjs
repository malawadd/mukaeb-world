import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { shotGraphics } from './trailer/graphics.mjs';
import { writeTrailerBed } from './trailer/score.mjs';

const evidence = '.evidence/mukaeb-trailer';
const editPath = process.argv[2] ?? `${evidence}/edit.json`;
const edit = JSON.parse(await readFile(editPath, 'utf8'));
const editName = basename(editPath, extname(editPath));
const work = `${evidence}/work/${editName}`;
const exports = process.env.MUKAEB_TRAILER_REVIEW === '1'
  ? `${evidence}/review/${editName}` : '.social-exports/mukaeb-world-trailer';
const fps = 30;
const duration = edit.duration ?? 150;
const chapters = edit.chapters ?? [['opening', 0, 35], ['journey', 35, 62], ['combat', 62, 99], ['exchange', 99, 144]];
const audioDirectory = `${evidence}/${edit.audioDirectory ?? 'raw/audio'}`;
const narration = `${audioDirectory}/${edit.narration ?? 'narration.wav'}`;
const captionsSource = `${audioDirectory}/${edit.captions ?? 'captions.en.srt'}`;
const captions = `${exports}/captions.en.srt`;
const codec = process.env.MUKAEB_TRAILER_NVENC === '1'
  ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'constqp', '-qp', '18', '-bf', '0', '-threads', '2']
  : ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-threads', '2', '-crf', '18'];
await mkdir(work, { recursive: true });
await mkdir(exports, { recursive: true });

async function encode(args) {
  const child = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2', ...args],
    { stdio: ['ignore', 'inherit', 'inherit'] });
  const [code] = await once(child, 'exit');
  if (code !== 0) throw new Error(`FFmpeg stopped with ${code} while writing ${args.at(-1)}.`);
}

async function normalize(shot, index) {
  const id = `${work}/${String(index).padStart(2, '0')}`;
  const ass = shotGraphics(shot);
  const frames = Math.round(shot.seconds * fps);
  const filters = [`setpts=(PTS-STARTPTS)/${shot.speed ?? 1}`, `fps=${fps}`];
  if (shot.crop) filters.push(`crop=${shot.crop.join(':')}`);
  filters.push('scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos', 'pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x161917', 'setsar=1');
  if (shot.grade) filters.push(shot.grade);
  if (shot.title) filters.push('eq=brightness=-0.19:saturation=0.9');
  if (ass) {
    await writeFile(`${id}.ass`, ass);
    filters.push(`ass=${id}.ass`);
  }
  if (shot.fadeIn) filters.push(`fade=t=in:d=${shot.fadeIn}`);
  if (shot.fadeOut) filters.push(`fade=t=out:st=${shot.seconds - shot.fadeOut}:d=${shot.fadeOut}`);
  filters.push('tpad=stop_mode=clone:stop_duration=0.5', `trim=end_frame=${frames}`, 'setpts=N/(30*TB)');
  const result = `${id}.mp4`;
  console.log(`Picture ${index + 1}/${edit.shots.length} · ${shot.source} (${shot.seconds}s)`);
  await encode(['-ss', String(shot.from ?? 0), '-threads', '2', '-i', `${evidence}/raw/${shot.source}`, '-an', '-vf', filters.join(','),
    ...codec, '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', result]);
  return result.split('/').at(-1);
}

function checkTimeline() {
  let frames = 0;
  const cuts = new Set([0]);
  for (const shot of edit.shots) {
    if (!Number.isFinite(shot.seconds) || shot.seconds <= 0 || Math.abs(shot.seconds * fps - Math.round(shot.seconds * fps)) > .001) {
      throw new Error(`Set an exact positive 30 fps duration for ${shot.source}.`);
    }
    frames += Math.round(shot.seconds * fps);
    cuts.add(frames);
  }
  if (frames !== duration * fps) throw new Error(`Expected ${duration * fps} frames; received ${frames}.`);
  for (const [name, from, end] of chapters) {
    if (from >= end || !cuts.has(from * fps) || !cuts.has(end * fps)) throw new Error(`Set ${name} to start and end on shot boundaries.`);
  }
}

async function output(name, list, from, seconds, subtitles = false) {
  const concat = `${work}/${name}.ffconcat`;
  await writeFile(concat, list.map((item) => `file '${item}'`).join('\n') + '\n');
  await encode(['-f', 'concat', '-safe', '0', '-i', concat, '-ss', String(from), '-i', `${work}/mix.wav`,
    ...(subtitles ? ['-i', captions] : []),
    '-map', '0:v:0', '-map', '1:a:0',
    ...(subtitles ? ['-map', '2:s:0', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng', '-disposition:s:0', '0'] : []),
    '-t', String(seconds), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart',
    '-metadata', 'title=Mukaeb World — A Light Beyond the Court', '-metadata', 'comment=In-engine Mukaeb World footage with AI-generated Codex narration',
    `${exports}/${name}.mp4`]);
}

async function writeCaptions() {
  const dialogue = (await readFile(captionsSource, 'utf8')).replace(/\r/g, '').trim().split(/\n\n+/).map((cue) => cue.split('\n').slice(1).join('\n'));
  const cues = [...dialogue, ...(edit.captionCues ?? [])].sort();
  await writeFile(captions, cues.map((cue, index) => `${index + 1}\n${cue}`).join('\n\n') + '\n');
}

checkTimeline();
const assets = [];
for (const [index, shot] of edit.shots.entries()) assets.push(await normalize(shot, index));
await writeTrailerBed(`${work}/bed.wav`, edit, duration);
await writeCaptions();
await encode(['-i', `${work}/bed.wav`, '-i', narration, '-filter_complex',
  '[1:a]aformat=channel_layouts=stereo,highpass=f=70,volume=1.35,asplit=2[side][voice];[0:a][side]sidechaincompress=threshold=0.032:ratio=2.4:attack=25:release=260[bed];[bed][voice]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.3:LRA=10,aresample=48000[out]',
  '-map', '[out]', '-t', String(duration), '-c:a', 'pcm_s24le', `${work}/mix.wav`]);
await output('mukaeb-world-a-light-beyond-the-court', assets, 0, duration, true);
for (const [name, from, end] of chapters) {
  let at = 0;
  const list = assets.filter((_, index) => {
    const include = at >= from * fps && at < end * fps;
    at += Math.round(edit.shots[index].seconds * fps);
    return include;
  });
  await output(name, list, from, end - from);
}
await copyFile(narration, `${exports}/narration.wav`);
console.log(exports);
