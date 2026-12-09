import type { Clip, Vec3 } from '../character/animations/model';

export type PoseBeat = { left: Vec3; right: Vec3; accent: number; weight: number; tilt: Vec3 };
type Sweep = {
  lead: 'left' | 'right' | 'both';
  contact: string;
  load: Vec3;
  strike: Vec3;
  follow: Vec3;
  pitch: number;
  roll: number;
  loadFrames?: number;
};

export const origin: Vec3 = [0, 0, 0];
export const mul = ([x, y, z]: Vec3, amount: number): Vec3 => [x * amount, y * amount, z * amount];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const ease = (value: number) => {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
};
const inRange = (frame: number, a: number, b: number) => ease((frame - a) / Math.max(1, b - a));
const blend = (from: Vec3, to: Vec3, t: number) => add(mul(from, 1 - t), mul(to, t));
const cueAt = (clip: Clip, name: string) => clip.cues.find((cue) => cue.name === name)?.frame;

const blade = (load: Vec3, strike: Vec3, follow: Vec3, pitch: number, roll: number, loadFrames?: number): Sweep =>
  ({ lead: 'right', contact: 'blade-contact', load, strike, follow, pitch, roll, loadFrames });

const sweeps: Record<string, Sweep> = {
  'sword-slash-out': blade([.24, .08, -.34], [-.28, .08, .95], [-.48, -.12, .42], .14, .09),
  'sword-slash-return': blade([-.41, .08, -.12], [.20, .08, .96], [.45, -.12, .32], .12, -.11),
  'sword-combo-finisher': blade([.17, .33, -.32], [-.24, -.05, .94], [-.36, -.22, .37], .22, .12),
  'sword-thrust': blade([.12, -.10, -.44], [-.15, .01, .98], [-.10, .01, .58], .27, .01),
  'sword-heavy-overhead': blade([.07, .40, -.15], [-.08, .60, .79], [-.12, -.10, .55], .25, -.06, 4),
  'sword-running-cut': blade([.24, .04, -.39], [-.34, -.06, .92], [-.53, -.10, .40], .18, .12),
  'sword-aerial-cut': blade([.15, .32, -.25], [-.24, -.36, .90], [-.41, -.24, .35], .23, .08),
  'sword-riposte': blade([.13, .06, -.35], [-.18, .05, .98], [-.14, -.04, .45], .17, .02, 3),
  punch: { lead: 'right', contact: 'punch-contact', load: [.16, .02, -.44], strike: [-.12, .04, .99],
    follow: [-.08, -.05, .57], pitch: .26, roll: .14, loadFrames: 4 },
  'guard-parry': { lead: 'right', contact: 'blade-deflect', load: [.23, -.08, -.30], strike: [-.70, .25, .62],
    follow: [-.25, .18, .28], pitch: .11, roll: -.10, loadFrames: 3 },
  'guard-shield-bash': { lead: 'left', contact: 'shield-contact', load: [-.12, -.13, -.36], strike: [.31, .04, .94],
    follow: [.13, -.14, .48], pitch: .24, roll: -.12, loadFrames: 3 },
  'cast-bolt': { lead: 'right', contact: 'release', load: [.13, .17, -.35], strike: [-.17, .13, .97],
    follow: [.10, .13, .34], pitch: .20, roll: .08, loadFrames: 3 },
  'cast-lob': { lead: 'right', contact: 'release', load: [.17, .46, -.20], strike: [-.05, .52, .84],
    follow: [-.17, -.25, .31], pitch: .11, roll: .09 },
  'cast-release': { lead: 'both', contact: 'release', load: [-.13, .04, -.37], strike: [.26, .28, .91],
    follow: [.46, .12, .27], pitch: .25, roll: .02 },
  'cast-ground-burst': { lead: 'both', contact: 'ground-contact', load: [.10, .63, -.10], strike: [.12, -.19, .61],
    follow: [.39, .10, .23], pitch: .22, roll: 0 },
  'cast-ward': { lead: 'both', contact: 'release', load: [-.36, -.08, -.20], strike: [.67, .19, .69],
    follow: [.60, .12, .55], pitch: -.13, roll: 0 },
  'cast-heal': { lead: 'both', contact: 'release', load: [-.31, -.15, -.17], strike: [.41, .65, .32],
    follow: [.51, .20, .21], pitch: -.13, roll: 0 },
  'cast-enchant': { lead: 'left', contact: 'release', load: [-.34, .18, -.31], strike: [.37, .22, .43],
    follow: [-.14, .14, .13], pitch: .09, roll: .11 },
  'cast-summon': { lead: 'both', contact: 'release', load: [.48, .23, -.05], strike: [.35, -.33, .73],
    follow: [.34, -.20, .32], pitch: .20, roll: 0 },
};

function directed(lead: Sweep['lead'], path: Vec3, accent: number, weight: number, tilt: Vec3): PoseBeat {
  const [x, y, z] = path;
  if (lead === 'both') return { left: [-x, y, z], right: path, accent, weight, tilt };
  const counter: Vec3 = lead === 'left' ? [Math.abs(x) * .4, .03 * weight, -.23 * z]
    : [-Math.abs(x) * .4, .03 * weight, -.23 * z];
  return { left: lead === 'left' ? path : counter, right: lead === 'right' ? path : counter, accent, weight, tilt };
}

function sweepBeat(clip: Clip, frame: number, action: Sweep) {
  const contact = cueAt(clip, action.contact) ?? Math.round(clip.frames * .54);
  const wind = Math.max(1, contact - (action.loadFrames ?? 4));
  const follow = Math.min(clip.frames - 1, contact + (clip.id === 'cast-ward' ? 8 : 3));
  const path = frame < wind ? mul(action.load, inRange(frame, 0, wind))
    : frame <= contact ? blend(action.load, action.strike, inRange(frame, wind, contact))
    : frame <= follow ? blend(action.strike, action.follow, inRange(frame, contact, follow))
    : mul(action.follow, 1 - inRange(frame, follow, clip.frames));
  const accent = frame <= wind ? -.7 * inRange(frame, 0, wind)
    : frame <= contact ? -.7 + 1.7 * inRange(frame, wind, contact)
    : 1 - inRange(frame, contact, Math.min(clip.frames, follow + 2));
  const weight = frame <= contact + 1 ? -.32 + 1.32 * inRange(frame, wind, contact + 1)
    : 1 - inRange(frame, contact + 1, clip.frames);
  const settle = inRange(frame, 0, wind) * (1 - inRange(frame, follow, clip.frames));
  return directed(action.lead, path, accent, weight * settle, [action.pitch, 0, action.roll]);
}

const guard: Vec3 = [.31, -.05, .43];

function holdingBeat(clip: Clip, frame: number): PoseBeat | undefined {
  const age = frame / clip.frames;
  if (clip.id.startsWith('guard-')) {
    const weight = clip.id === 'guard-raise' ? inRange(frame, 0, 11) : clip.id === 'guard-lower' ? 1 - ease(age) : 1;
    const recoil = clip.id === 'guard-block-recoil' ? Math.max(0, 1 - Math.abs(frame - 7.5) / 4.5) : 0;
    const left = add(mul(guard, weight), [0, -.2 * recoil, -.75 * recoil]);
    return { left, right: [-.08 * recoil, .12 * recoil, -.24 * recoil],
      accent: .38 * weight - recoil, weight: -recoil, tilt: [.12, -.06, .10] };
  }
  if (clip.id === 'sword-spin') {
    const active = inRange(frame, 8, 11) * (1 - inRange(frame, 22, 28));
    return directed('right', [.84 * active, .09 * active, .12 * active], active * .45, active, [.12, 0, -.12]);
  }
  if (clip.id === 'cast-aim' || clip.id === 'cast-channel' || clip.id === 'cast-charge') {
    const charge = clip.id === 'cast-charge';
    const beam = clip.id === 'cast-channel';
    const amount = charge ? inRange(frame, 0, 12) : 1;
    const pulse = charge ? amount : .55 + .45 * Math.sin(age * Math.PI) ** 2;
    const path: Vec3 = charge ? [-.34, .11, .37] : beam ? [-.12, .12, .69] : [-.13, .04, .32];
    return directed(charge ? 'both' : 'right', mul(path, amount), .60 * pulse, .24 * amount, [.06, 0, 0]);
  }
  return undefined;
}

export function poseBeat(clip: Clip, frame: number): PoseBeat | undefined {
  const sweep = sweeps[clip.id];
  return sweep ? sweepBeat(clip, frame, sweep) : holdingBeat(clip, frame);
}
