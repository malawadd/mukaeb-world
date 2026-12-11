import { getClip } from '../../character/animations/catalog';
import { FPS } from '../../character/animations/model';
import { motionSeconds } from '../../workshop/catalog';

type Gear = 'gloves' | 'gauntlets' | 'frost';
type HandMove = 'action' | 'attack' | 'special';
export type Move = {
  label: string;
  gear: Gear;
  length: number;
  hits: number[];
  clip?: string;
  motion?: HandMove;
  start: number;
};

function sword(label: string, id: string): Move {
  const clip = getClip('sword-' + id)!;
  const cue = (name: string) => clip.cues.find(c => c.name === name)?.frame;
  const hits = [cue('blade-contact') ?? cue('blade-active-end')!];
  return { label, clip: clip.id, gear: 'gloves', start: 0, hits, length: cue('combo-link') ?? clip.frames - 6 };
}

function gloves(label: string, gear: Gear, motion: HandMove, phases: number[]): Move {
  const frames = motionSeconds[motion] * FPS;
  const start = Math.round(frames * .135);
  const hits = phases.map(t => Math.round(t * frames) - start);
  return { label, gear, motion, start, hits, length: hits.at(-1)! + 6 };
}

export const moves = {
  slash: sword('Outward slash', 'slash-out'),
  return: sword('Return slash', 'slash-return'),
  aerial: sword('Aerial cut', 'aerial-cut'),
  spin: sword('Spin', 'spin'),
  finish: sword('Finisher', 'combo-finisher'),
  twin: gloves('One-two', 'gloves', 'action', [.295, .54]),
  hook: gloves('Cloud hook', 'gloves', 'attack', [.42]),
  comet: gloves('Comet flurry', 'gloves', 'special', [.29, .39, .49, .63]),
  hammer: gloves('Hammer drop', 'gauntlets', 'attack', [.42]),
  frost: gloves('Ice crosscut', 'frost', 'attack', [.42]),
};

export type MoveId = keyof typeof moves;
export type QueuedMove = { id: MoveId; at: number };
export const moveIds = Object.keys(moves) as MoveId[];
export const limit = 6;
export const presets: { name: string; chain: MoveId[] }[] = [
  { name: 'Dusk relay', chain: ['slash', 'return', 'twin', 'finish'] },
  { name: 'Sword dance', chain: ['slash', 'return', 'spin', 'aerial', 'finish'] },
  { name: 'Cloud rush', chain: ['twin', 'hook', 'comet'] },
  { name: 'Winter forge', chain: ['frost', 'aerial', 'hammer'] },
  { name: 'Falling stars', chain: ['hook', 'slash', 'comet', 'aerial'] },
];

export function sequence(chain: readonly (MoveId | QueuedMove)[], live: boolean) {
  let frames = 0;
  const steps = chain.map((input, index) => {
    const id = typeof input === 'string' ? input : input.id;
    // An input during recovery can continue this chain without rewriting its past.
    const start = typeof input === 'string' ? frames : Math.max(frames, input.at);
    const move = moves[id];
    frames = start + move.length;
    return { id, index, start, move, end: frames };
  });
  const beats = steps.flatMap(step => step.move.hits.map((frame, n) => ({
    frame: step.start + frame, step, left: (step.id === 'twin' || step.id === 'comet') && n % 2 === 0,
  })));
  return { steps, beats, frames: frames + 15, playback: live ? 'once' as const : 'loop' as const };
}

export type Sequence = ReturnType<typeof sequence>;
export type Step = Sequence['steps'][number];

export function activeStep({ steps }: Sequence, time: number) {
  for (let i = steps.length - 1; i >= 0; i--) if (steps[i].start <= time) return steps[i];
}
