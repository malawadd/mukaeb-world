import type { FaceReaction } from '../faceDrawing';
import { defineClip, FPS, joint, key, type ResolvedPose } from './model';

export type ConversationIntent = 'greet' | 'explain' | 'praise' | 'warn';
export type ConversationStyle = 'steady' | 'warm' | 'bright';
export type ConversationSample = {
  seconds: number;
  lineSeconds?: number;
  text?: string;
  role: 'speak' | 'listen' | 'idle';
  style?: ConversationStyle;
  intent?: ConversationIntent;
  seed?: number;
  reducedMotion?: boolean;
};

type Word = { start: number; end: number; syllables: number; rounded: boolean };
type Speech = { duration: number; words: Word[]; accents: number[] };
const noSpeech: Speech = { duration: 0, words: [], accents: [] };
const timelines = new Map<string, Speech>();
const profiles = {
  steady: { pace: .92, right: 1, left: .28, tilt: -.7, breath: 1 },
  warm: { pace: .97, right: .6, left: .92, tilt: .85, breath: .8 },
  bright: { pace: 1.08, right: .87, left: .63, tilt: .52, breath: .95 },
} satisfies Record<ConversationStyle, { pace: number; right: number; left: number; tilt: number; breath: number }>;

function speechTimeline(text: string | undefined) {
  if (!text) return noSpeech;
  const existing = timelines.get(text);
  if (existing) return existing;
  const words: Word[] = [];
  const accents: number[] = [];
  let time = .12;
  let nextAccent = .20;
  for (const token of text.match(/[\p{L}\p{N}]+(?:[’'][\p{L}]+)*|[.!?…]+|[,;:—]+/gu) ?? []) {
    if (/^[.!?…,;:—]/u.test(token)) {
      const fullStop = /^[.!?…]/u.test(token);
      time += fullStop ? .29 : .17;
      if (fullStop) nextAccent = Math.min(time, nextAccent);
      continue;
    }
    const vowels = token.match(/[aeiouyà-ø]+/giu)?.length ?? Math.ceil(token.length / 4);
    const syllables = Math.min(5, Math.max(1, vowels));
    const end = time + .11 + syllables * .104;
    if (time >= nextAccent && (token.length > 3 || !accents.length)) {
      accents.push(time);
      nextAccent = time + 1.05;
    }
    words.push({ start: time, end, syllables, rounded: /[ou]/i.test(token) });
    time = end + .035;
  }
  const result = { duration: words.at(-1)?.end ?? 0, words, accents };
  if (timelines.size >= 64) {
    const oldest = timelines.keys().next().value;
    if (oldest !== undefined) timelines.delete(oldest);
  }
  timelines.set(text, result);
  return result;
}

function envelope(time: number, start: number, length: number) {
  const phase = (time - start) / length;
  return phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) ** 2 : 0;
}

function mouthShape(timeline: Speech, time: number) {
  const word = timeline.words.find(({ start, end }) => time >= start && time < end);
  if (!word) return 0;
  const phase = ((time - word.start) / (word.end - word.start) * word.syllables) % 1;
  const openness = Math.sin(Math.PI * phase) * (word.rounded ? 1 : .79);
  return Math.round(openness * 4) / 4;
}

function eyesAt(seconds: number, seed: number) {
  const period = 4.13 + (Math.abs(seed * .37) % .9);
  const phase = (seconds + Math.abs(seed) * .84 + .57) % period;
  return Math.round(envelope(phase, period - .22, .19) * 4) / 4;
}

export function conversationSpeechDuration(text: string | undefined, style: ConversationStyle = 'steady') {
  return speechTimeline(text).duration / profiles[style].pace;
}

export function sampleConversation({
  seconds, lineSeconds = seconds, text, role, style = 'steady', intent = 'explain', seed = 0, reducedMotion = false,
}: ConversationSample): ResolvedPose {
  const profile = profiles[style];
  const activeTime = Math.max(0, seconds);
  const lineTime = Math.max(0, lineSeconds) * profile.pace;
  const timeline = role === 'idle' ? noSpeech : speechTimeline(text);
  const speaking = role === 'speak' && lineTime < timeline.duration;
  const listen = role === 'listen';
  const amplitude = reducedMotion ? .23 : 1;
  const breath = Math.sin(activeTime * 2.24 + seed * .81) * .044 * profile.breath * amplitude;
  const shift = Math.sin(activeTime * 1.18 + seed * 1.73) * amplitude;
  const accents = timeline.accents.reduce((peak, time) => Math.max(peak, envelope(lineTime, time - .12, .69)), 0);
  const accent = role === 'speak' ? accents : 0;
  const nod = listen ? envelope(lineTime, .64, .54) * .65 + envelope(lineTime, Math.max(1.42, timeline.duration + .26), .66)
    : role === 'speak' && intent === 'praise' ? envelope(lineTime, .26, .71) : 0;
  const gesture = accent * amplitude * (intent === 'warn' ? .78 : 1);
  const greeting = intent === 'greet' ? envelope(lineTime, .19, .82) * amplitude : 0;
  const left = gesture * profile.left;
  const right = gesture * profile.right + (role === 'speak' ? greeting * .28 : 0);
  const brow = speaking ? intent === 'warn' ? -.5 : accent > .48 ? .75 : .25 : 0;
  const blink = eyesAt(activeTime, seed);
  const happy = intent === 'praise' || (style === 'warm' && (role === 'listen' || intent === 'greet'));
  const faceReaction: FaceReaction = { blink, mouth: speaking ? mouthShape(timeline, lineTime) : 0, brow, happy };

  return {
    body: joint(shift * .036, breath - .026 * (left + right), .022 * gesture,
      -.021 + (nod * .12 - accent * .085) * amplitude, shift * .043 + gesture * profile.tilt * .092,
      shift * .033 - gesture * profile.tilt * .074),
    leftHand: joint(.10 * left, breath - shift * .029 + left * .35, .36 * left, -.54 * left, .22 * left, -.12 - left * .37),
    rightHand: joint(-.14 * right, breath + shift * .033 + right * .39, .43 * right, -.37 * right, -.31 * right, .12 + right * .46),
    leftFoot: joint(-.035, 0, .028, 0, -.07), rightFoot: joint(.036, 0, -.014, 0, .08),
    leftCoat: joint(0, 0, 0, left * -.10, 0, -.025 + shift * .021),
    rightCoat: joint(0, 0, 0, right * -.10, 0, .025 + shift * .021),
    face: blink > .75 ? 'blink' : happy ? 'happy' : 'neutral', faceReaction,
    sword: 'none', shield: 'none', item: 'none', hidden: false, turn: 0,
  };
}

function representativeClip(role: 'speak' | 'listen') {
  const frames = role === 'speak' ? 96 : 72;
  const text = role === 'speak' ? 'This path is clear. Watch for the marker.' : undefined;
  const pose = (frame: number) => sampleConversation({ seconds: frame / FPS, text, role, style: 'warm', seed: 2 });
  return defineClip({
    id: `conversation-${role}`, label: role === 'speak' ? 'Speaking' : 'Listening', frames, playback: 'loop',
    keys: [...Array.from({ length: frames / 2 }, (_, index) => key(index * 2, pose(index * 2))), key(frames, pose(0))],
  });
}

// Sprite-only scenes can sample these finite loops without caching a texture per line.
export const conversationListenClip = representativeClip('listen');
export const conversationSpeakClip = representativeClip('speak');
