import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { canonical, getVoices, nativeTake, voiceDependencies, wav } from './native-voice.mjs';
import { duration, lines } from './narration-lines.mjs';

const run = promisify(execFile);
const rate = 48_000;
const output = resolve('.evidence/mukaeb-trailer/raw/audio');
const args = process.argv.slice(2);
const value = name => args.find(arg => arg.startsWith(`${name}=`))?.slice(name.length + 1);
const scratch = args.includes('--scratch');

async function synthesize(deps, voice, line) {
  const failures = [];
  for (const mode of ['speech', 'cue', 'cue']) {
    try { return await nativeTake(deps, voice, line, mode); }
    catch (error) { failures.push(`${mode}: ${error.message}`); }
  }
  throw Error(`${voice} ${line.slice(0, 34)}: ${failures.join(' / ')}`);
}

async function audition(deps) {
  const voices = await getVoices(deps);
  const candidates = ['cove', 'spruce', 'ember', 'juniper'].filter(voice => voices.includes(voice)).slice(0, 2);
  if (candidates.length < 2) throw Error('Native Codex returned fewer than two audition voices.');
  const results = await Promise.all(candidates.map(async voice => {
    try {
      const { pcm, ...metadata } = await synthesize(deps, voice, lines[0].text);
      await writeFile(join(output, `audition-${voice}.wav`), wav(pcm));
      console.log(`Auditioned ${voice}: ${metadata.seconds.toFixed(2)}s (${metadata.mode}).`);
      return { voice, ...metadata };
    } catch (error) {
      console.error(error.message);
      return { voice, error: error.message };
    }
  }));
  await writeFile(join(output, 'voice-auditions.json'), JSON.stringify(results, null, 2));
  if (results.every(result => result.error)) throw Error('No native Codex voice audition finished.');
}

async function scratchTake(id, text) {
  const source = join(output, `${id}-sapi.wav`);
  const script = [
    "$speaker = New-Object -ComObject SAPI.SpVoice",
    "$voice = $speaker.GetVoices() | Where-Object { $_.GetDescription() -like '*David*' } | Select-Object -First 1",
    'if ($voice) { $speaker.Voice = $voice }',
    '$speaker.Rate = 0',
    '$out = New-Object -ComObject SAPI.SpFileStream',
    '$out.Open($env:MUKAEB_NARRATION_WAV, 3, $false)',
    '$speaker.AudioOutputStream = $out',
    '$speaker.Speak($env:MUKAEB_NARRATION_TEXT) | Out-Null',
    '$out.Close()',
  ].join('\n');
  await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true, timeout: 20_000, env: { ...process.env, MUKAEB_NARRATION_WAV: source, MUKAEB_NARRATION_TEXT: text },
  });
  return { pcm: await transcode(source, 'anull'), transcript: null, mode: 'sapi-scratch' };
}

async function transcode(file, filter) {
  const { stdout } = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-af', filter,
    '-ac', '1', '-ar', String(rate), '-f', 's16le', 'pipe:1'], { encoding: 'buffer', maxBuffer: 16_000_000, windowsHide: true });
  return stdout;
}

function level(pcm) {
  let peak = 0;
  let square = 0;
  let voiced = 0;
  for (let offset = 0; offset + 1 < pcm.length; offset += 2) {
    const sample = Math.abs(pcm.readInt16LE(offset));
    peak = Math.max(peak, sample);
    if (sample > 55) { square += sample ** 2; voiced++; }
  }
  if (!voiced) throw Error('Recorded audio was silent.');
  const gain = Math.min(27_500 / peak, 4_100 / Math.sqrt(square / voiced));
  const normalized = Buffer.alloc(pcm.length);
  for (let offset = 0; offset + 1 < pcm.length; offset += 2) {
    normalized.writeInt16LE(Math.round(pcm.readInt16LE(offset) * gain), offset);
  }
  return normalized;
}

function stamp(seconds) {
  const ticks = Math.round(seconds * 1_000);
  const pad = (value, width = 2) => String(value).padStart(width, '0');
  return `${pad(Math.floor(ticks / 3_600_000))}:${pad(Math.floor(ticks / 60_000) % 60)}:${pad(Math.floor(ticks / 1_000) % 60)},${pad(ticks % 1_000, 3)}`;
}

function wrapCaption(text) {
  if (text.length <= 42) return text;
  const middle = text.length / 2;
  const breaks = [...text.matchAll(/ /g)].map(match => match.index);
  const split = breaks.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return `${text.slice(0, split)}\n${text.slice(split + 1)}`;
}

function subtitles(cues) {
  let number = 0;
  return cues.flatMap(({ text, at, end }) => {
    const parts = text.length > 80 ? text.match(/.{1,76}(?: |$)/g).map(part => part.trim()) : [text];
    let cursor = at;
    const characters = parts.reduce((sum, part) => sum + part.length, 0);
    return parts.map(part => {
      const to = cursor + (end - at) * part.length / characters;
      const item = `${++number}\n${stamp(cursor)} --> ${stamp(to)}\n${wrapCaption(part)}\n`;
      cursor = to;
      return item;
    });
  }).join('\n');
}

async function record(deps, voice) {
  const stem = Buffer.alloc(duration * rate * 2);
  const cues = [];
  for (const line of lines) {
    const file = join(output, `${line.id}-${voice}.wav`);
    const evidence = join(output, `${line.id}-${voice}.json`);
    let take;
    try {
      const previous = JSON.parse(await readFile(evidence, 'utf8'));
      if (canonical(previous.text) !== canonical(line.text)) throw Error('The line changed.');
      take = { ...previous, pcm: (await readFile(file)).subarray(44) };
    } catch {
      take = scratch ? await scratchTake(line.id, line.text) : await synthesize(deps, voice, line.text);
      await writeFile(file, wav(take.pcm));
      const { pcm: _pcm, ...metadata } = take;
      await writeFile(evidence, JSON.stringify({ text: line.text, ...metadata }, null, 2));
    }
    const available = line.before - line.at - .12;
    let pcm = take.pcm;
    const speed = pcm.length / (rate * 2 * available);
    if (speed > 1.31) throw Error(`${line.id} needs a shorter take to fit its ${available.toFixed(1)}s slot.`);
    if (speed > 1) pcm = await transcode(file, `atempo=${(speed + .015).toFixed(4)}`);
    pcm = level(pcm);
    const offset = Math.round(rate * line.at) * 2;
    const end = line.at + pcm.length / (rate * 2);
    if (end >= line.before) throw Error(`${line.id} exceeds its narration window.`);
    pcm.copy(stem, offset);
    cues.push({ id: line.id, text: line.text, at: line.at, end, transcript: take.transcript, mode: take.mode });
    console.log(`${line.id}: ${stamp(line.at)}–${stamp(end)} (${take.mode})`);
  }
  const audio = join(output, scratch ? 'narration-scratch.wav' : 'narration.wav');
  const captions = join(output, scratch ? 'captions-scratch.en.srt' : 'captions.en.srt');
  const report = { source: scratch ? 'Windows SAPI scratch' : 'Codex CLI app-server native V3 WebRTC', voice, duration, audio, captions, cues };
  await Promise.all([
    writeFile(audio, wav(stem)),
    writeFile(captions, subtitles(cues)),
    writeFile(join(output, scratch ? 'narration-scratch.json' : 'narration.json'), JSON.stringify(report, null, 2)),
  ]);
}

try {
  await mkdir(output, { recursive: true });
  const deps = scratch ? null : await voiceDependencies(output);
  if (args.includes('--audition')) await audition(deps);
  else await record(deps, scratch ? 'david' : value('--voice') ?? 'cove');
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
