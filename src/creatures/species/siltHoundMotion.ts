import { cue, defineClip, joint, key, type Pose } from '../model';
import { houndAnkle, houndHeight, houndLegRest, houndLegs, houndLegZ, solveHoundLeg, type HoundLeg } from './siltHoundRig';

type Paw = readonly [lift: number, reach: number];
type Stance = { rise?: number; pitch?: number; yaw?: number; roll?: number; slide?: number; paws?: Partial<Record<HoundLeg, Paw>> };

function stance({ rise = 0, pitch = 0, yaw = 0, roll = 0, slide = 0, paws = {} }: Stance = {}, detail: Pose = {}): Pose {
  const pose: Record<string, ReturnType<typeof joint>> = { body: joint(0, rise, slide, pitch, yaw, roll), ...detail };
  const sin = Math.sin(pitch), cos = Math.cos(pitch), leanSin = Math.sin(roll), leanCos = Math.cos(roll);
  for (const leg of houndLegs) {
    const fore = leg.startsWith('fore'), z = houndLegZ(leg);
    const [lift, reach] = paws[leg] ?? [0, 0];
    const up = houndAnkle + lift - houndHeight - rise;
    const ahead = z + (fore ? .024 : -.036) + reach - slide;
    const side = leg.endsWith('left') ? -.314 : .314;
    const legY = (up * cos + ahead * sin) * leanCos - side * leanSin;
    const angles = solveHoundLeg(fore, legY, ahead * cos - up * sin - z);
    const [a, b, c] = angles.map((angle, index) => angle - houndLegRest(leg)[index]);
    pose[leg] = joint(0, 0, 0, a);
    pose[leg + '-shin'] = joint(0, 0, 0, b);
    pose[leg + '-paw'] = joint(0, 0, 0, c - pitch, 0, -roll);
  }
  return pose;
}

const ears = (a: number, b = a): Pose => ({
  'ear-left': joint(0, 0, 0, a, -.08 - a * .19),
  'ear-right': joint(0, 0, 0, b, .08 + b * .17),
});
const closed: Pose = { 'lid-left': joint(0, -.17), 'lid-right': joint(0, -.17) };
const ready = stance({}, { head: joint(0, 0, .026, .10), tail: joint(0, 0, 0, .12), ...ears(.12, .08) });
const low = stance({ rise: -.20, pitch: .16, slide: -.04 }, {
  head: joint(0, -.02, .076, .51), tail: joint(0, 0, 0, -.30), ...ears(.44, .31),
});
const sleepPaws = { 'fore-left': [0, .61], 'fore-right': [0, .59], 'hind-left': [0, .13], 'hind-right': [0, .10] } as const;
const sleeping = (breath = 0) => stance({ rise: -.39 + breath, pitch: .055, paws: sleepPaws }, {
  head: joint(-.045, -.09, .025, .58, -.22), tail: joint(0, -.04, 0, -.65, 1.02),
  'tail-tip': joint(0, 0, 0, -.17, .36), ...ears(.63, .50), ...closed,
});
const windup = stance({ rise: -.18, pitch: -.21, slide: -.22, paws: { 'fore-left': [.10, .11], 'fore-right': [0, .16] } }, {
  head: joint(0, 0, -.09, -.05), jaw: joint(0, 0, 0, .29), tail: joint(0, 0, 0, .18), ...ears(.39, .37),
});
const snap = stance({ rise: .018, pitch: .13, slide: .12, paws: {
  'fore-left': [.11, .25], 'fore-right': [.19, .20], 'hind-left': [.13, -.20], 'hind-right': [.02, -.19],
} }, { head: joint(0, 0, .143, -.045), jaw: joint(0, 0, 0, .01), tail: joint(0, 0, 0, -.38), ...ears(.54) });
const catchPaws = { 'fore-left': [0, .22], 'fore-right': [0, .30], 'hind-left': [0, -.22], 'hind-right': [0, -.17] } as const;
const catchPose = stance({ rise: -.19, pitch: .17, slide: .15, paws: catchPaws }, {
  head: joint(0, -.015, .076, .29), jaw: joint(0, 0, 0, .17), tail: joint(0, 0, 0, -.23, .11), ...ears(.57),
});

function folded(y: number, roll: number, pitch = 0): Pose {
  const parts: Record<string, ReturnType<typeof joint>> = {
    body: joint(0, y, 0, pitch, -.07, roll), head: joint(0, -.16, -.15, .57, .24),
    tail: joint(0, -.03, 0, -.48, .84), 'tail-tip': joint(0, 0, 0, .22, .4), ...ears(.79, .69), ...closed,
  };
  for (const leg of houndLegs) {
    const fore = leg.startsWith('fore'), sign = leg.includes('left') ? -1 : 1;
    parts[leg] = joint(0, .02, 0, fore ? .58 : -.62, 0, sign * -.22);
    parts[leg + '-shin'] = joint(0, 0, 0, fore ? -1.17 : 1.16);
    parts[leg + '-paw'] = joint(0, 0, 0, fore ? .44 : -.34);
  }
  return parts;
}

type Gait = { id: string; label: string; frames: number; distance: number; plants: readonly number[]; stance: number; lift: number; scent?: boolean };

function gait(spec: Gait) {
  function poseAt(t: number) {
    const round = (n: number) => Math.round(n * 1000000) / 1000000;
    const phase = t % 1, paws: Partial<Record<HoundLeg, Paw>> = {};
    for (const [index, leg] of houndLegs.entries()) {
      const at = (phase + 1 - spec.plants[index]) % 1;
      const swing = Math.max(0, (at - spec.stance) / (1 - spec.stance));
      const reach = spec.distance * spec.stance / 2;
      const z = at <= spec.stance ? reach - at * spec.distance : (swing * 2 - 1) * reach;
      paws[leg] = [round(spec.lift * Math.sin(Math.PI * swing)), round(z)];
    }
    const bob = Math.cos(phase * 4 * Math.PI);
    const rise = spec.lift > .25 ? .075 * Math.sin(phase * 2 * Math.PI) - .095 : .027 * bob - .056;
    return stance({ rise, pitch: (spec.scent ? .12 : .02) + bob * .037, paws }, {
      head: joint(0, spec.scent ? -.055 : .01, spec.scent ? .06 : .031, spec.scent ? .58 + bob * .08 : -.022 - bob * .054),
      tail: joint(0, 0, 0, spec.lift * -.73, Math.sin(phase * Math.PI * 2) * .22),
      'tail-tip': joint(0, 0, 0, bob * .10, Math.sin((phase - .13) * Math.PI * 2) * .18),
      ...ears(spec.lift + bob * .07, spec.lift - bob * .08),
    });
  }

  const positions = new Set([0, spec.frames]);
  for (let frame = 2; frame < spec.frames; frame += 2) positions.add(frame);
  const plants = spec.plants.map((plant) => Math.round(plant * spec.frames));
  plants.forEach((frame) => positions.add(frame));
  return defineClip({
    id: spec.id, label: spec.label, frames: spec.frames, playback: 'loop',
    keys: [...positions].sort((a, b) => a - b).map((frame) => key(frame, poseAt(frame / spec.frames))),
    cues: plants.map((frame, i) => cue(frame, houndLegs[i] + '-plant')),
    travel: [[0, [0, 0, 0]], [spec.frames, [0, 0, spec.distance]]],
  });
}

const idle = stance();
const down = folded(-.305, 1.23, .08);
const flinch = stance({ rise: -.073, pitch: -.18, roll: .15, slide: -.10, paws: { 'fore-right': [.16, -.08] } }, {
  head: joint(-.05, -.01, -.06, -.27, -.23), ...ears(.63, .46), tail: joint(0, -.06, 0, -.54, .24),
});
const dig = (left: boolean) => stance({ rise: -.18, pitch: .25, paws: {
  'fore-left': left ? [.20, .24] : [0, -.15], 'fore-right': left ? [0, -.15] : [.20, .24],
} }, { head: joint(0, -.052, .052, .32, left ? -.10 : .10), ...ears(.38), tail: joint(0, 0, 0, .31, left ? .24 : -.24) });

export const siltHoundClips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 56, playback: 'loop', keys: [
    key(0, idle), key(17, stance({ rise: .022 }, { head: joint(0, 0, 0, -.035), tail: joint(0, 0, 0, .07, .16), ...ears(.10, .30) })),
    key(38, stance({ rise: -.018 }, { head: joint(0, 0, 0, .04), tail: joint(0, 0, 0, -.06, -.13) })), key(56, idle),
  ] }),
  defineClip({ id: 'alert', label: 'Alert', frames: 26, keys: [key(0, idle),
    key(5, stance({ rise: .013, pitch: -.10 }, { head: joint(0, .015, .039, -.21, -.25), tail: joint(0, 0, 0, .30), ...ears(-.17, -.25) })),
    key(13, { ...ready, head: joint(0, .011, .039, -.12, .22), ...ears(-.25, .08) }), key(26, ready)], cues: [cue(5, 'ears-prick')] }),
  defineClip({ id: 'turn', label: 'Turn in place', frames: 27, keys: [key(0, idle),
    key(7, stance({ yaw: .16, roll: -.08, paws: { 'fore-right': [.17, .18] } }, { head: joint(0, 0, 0, .03, .54), ...ears(.17, -.14) })),
    key(15, stance({ yaw: .89, roll: .08, paws: { 'fore-left': [.11, .11], 'hind-right': [.10, -.06] } }, { tail: joint(0, 0, 0, 0, -.53) })),
    key(27, stance({ yaw: 1.57 }))], cues: [cue(19, 'paw-plant')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 34, keys: [key(0, idle), key(10, low),
    key(17, stance({ rise: -.33, pitch: .075, paws: sleepPaws }, { head: joint(0, -.025, .018, .45), tail: joint(0, 0, 0, -.54, .70) })),
    key(34, sleeping())], cues: [cue(24, 'chin-down')] }),
  defineClip({ id: 'sleep', label: 'Sleep', frames: 72, playback: 'loop', keys: [key(0, sleeping()), key(33, sleeping(.024)), key(72, sleeping())] }),
  defineClip({ id: 'wake', label: 'Wake and yawn', frames: 39, keys: [key(0, sleeping()),
    key(8, { ...sleeping(), ...ears(-.10, .32) }), key(19, { ...low, head: joint(0, .025, .04, -.26), jaw: joint(0, 0, 0, .73), ...closed }),
    key(31, stance({ rise: -.05, pitch: -.11 }, { head: joint(0, 0, 0, -.10), ...ears(.05, -.14) })), key(39, idle)], cues: [cue(19, 'yawn')] }),
  defineClip({ id: 'feed', label: 'Feed and chew', frames: 32, playback: 'loop', keys: [key(0, low),
    key(6, { ...low, head: joint(0, -.05, .09, .65), jaw: joint(0, 0, 0, .29) }),
    key(10, { ...low, head: joint(0, -.03, .105, .64) }),
    key(17, { ...low, head: joint(0, -.01, .11, .53, .06), jaw: joint(0, 0, 0, .19) }),
    key(22, { ...low, head: joint(0, -.024, .108, .61, -.05) }),
    key(27, { ...low, jaw: joint(0, 0, 0, .13) }), key(32, low)], cues: [cue(10, 'bite-contact'), cue(22, 'chew')] }),
  defineClip({ id: 'startle', label: 'Startled jump', frames: 24, keys: [key(0, idle),
    key(5, stance({ rise: -.05, pitch: -.21, slide: -.08 }, { head: joint(0, 0, 0, -.31), ...ears(.72), tail: joint(0, 0, 0, -.29) })),
    key(9, stance({ rise: .14, pitch: -.13, slide: -.03, paws: { 'fore-left': [.23, -.14], 'fore-right': [.24, -.15], 'hind-left': [.17, -.1], 'hind-right': [.18, -.12] } }, { ...ears(.50) })),
    key(15, low), key(24, ready)], cues: [cue(9, 'airborne'), cue(15, 'land')], travel: [[0, [0, 0, 0]], [15, [0, 0, -.44]]] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 16, keys: [key(0, ready), key(3, flinch), key(7, { ...flinch, head: joint(-.05, 0, 0, -.14, -.15) }), key(16, ready)], cues: [cue(3, 'hit-reaction')] }),
  defineClip({ id: 'recover', label: 'Recover stance', frames: 22, keys: [key(0, flinch),
    key(10, stance({ rise: -.03, roll: -.085, paws: { 'fore-right': [.08, .11] } }, { ...ears(.47, .20), tail: joint(0, 0, 0, -.19, -.22) })),
    key(22, idle)], cues: [cue(17, 'paw-plant')] }),
  defineClip({ id: 'signal', label: 'Pack bark', frames: 32, keys: [key(0, idle), key(7, low),
    key(10, stance({ rise: -.081, pitch: .066 }, { head: joint(0, .02, .038, -.164), jaw: joint(0, 0, 0, .32), tail: joint(0, 0, 0, .20) })),
    key(12, stance({ rise: .014, pitch: -.085 }, { head: joint(0, .035, .022, -.38), jaw: joint(0, 0, 0, .49), ...ears(-.10, -.20), tail: joint(0, 0, 0, .39) })),
    key(17, { ...ready, head: joint(0, .032, .026, -.28), jaw: joint(0, 0, 0, .13) }),
    key(23, { ...ready, head: joint(0, .045, .028, -.44), jaw: joint(0, 0, 0, .53) }), key(32, ready)], cues: [cue(12, 'bark'), cue(23, 'bark-repeat')] }),
  gait({ id: 'scent-tracking', label: 'Scent tracking', frames: 40, distance: .63, plants: [0, .5, .75, .25], stance: .70, lift: .087, scent: true }),
  gait({ id: 'walk', label: 'Walk', frames: 34, distance: .68, plants: [0, .50, 26 / 34, 9 / 34], stance: .70, lift: .11 }),
  gait({ id: 'trot', label: 'Trot', frames: 22, distance: .91, plants: [0, .50, .50, 0], stance: .55, lift: .18 }),
  gait({ id: 'gallop', label: 'Gallop', frames: 18, distance: 1.28, plants: [0, 2 / 18, 9 / 18, 11 / 18], stance: .37, lift: .32 }),
  defineClip({ id: 'dig', label: 'Dig', frames: 32, playback: 'loop', keys: [key(0, dig(true)),
    key(7, stance({ rise: -.25, pitch: .25 }, { ...ears(.31) })), key(12, dig(false)), key(19, stance({ rise: -.25, pitch: .28 }, { ...ears(.35) })),
    key(25, dig(true)), key(32, dig(true))], cues: [cue(7, 'left-paw-scrape'), cue(19, 'right-paw-scrape')] }),
  defineClip({ id: 'pack-bow', label: 'Pack bow', frames: 37, keys: [key(0, idle), key(11, low),
    key(17, stance({ rise: -.20, pitch: .37, paws: { 'fore-left': [0, .19], 'fore-right': [0, .23] } }, { head: joint(0, 0, .06, -.29), tail: joint(0, 0, 0, .43, .32), ...ears(-.06, -.14) })),
    key(23, stance({ rise: -.17, pitch: .38, paws: { 'fore-left': [0, .19], 'fore-right': [0, .23] } }, { head: joint(0, 0, .06, -.27), tail: joint(0, 0, 0, .43, -.34), ...ears(-.11, -.05) })),
    key(37, ready)], cues: [cue(17, 'pack-invitation')] }),
  defineClip({ id: 'shoulder-roll', label: 'Shoulder roll', frames: 34, keys: [key(0, idle), key(6, low), key(10, folded(-.12, .68, .18)),
    key(17, folded(.055, Math.PI, .08)), key(24, folded(-.23, Math.PI * 1.58, -.12)),
    key(27, folded(-.092, 5.8, .072)),
    key(29, { ...low, body: joint(0, -.20, -.04, .16, 0, 2 * Math.PI) }), key(34, { ...idle, body: joint(0, 0, 0, 0, 0, 2 * Math.PI) })],
    cues: [cue(10, 'shoulder-touch'), cue(29, 'paws-return')], travel: [[0, [0, 0, 0]], [17, [.56, 0, 0]], [34, [1.22, 0, 0]]] }),
  defineClip({ id: 'lunge-wind-up', label: 'Lunge wind-up', frames: 22, keys: [key(0, ready), key(7, { ...windup, jaw: joint(0, 0, 0, .10) }),
    key(15, windup), key(22, windup)], cues: [cue(7, 'attack-tell'), cue(22, 'lunge-ready')] }),
  defineClip({ id: 'jaw-snap', label: 'Lunging jaw snap', frames: 19, keys: [key(0, windup),
    key(6, { ...snap, jaw: joint(0, 0, 0, .71), head: joint(0, .02, .07, -.16) }),
    key(9, snap), key(14, catchPose), key(19, catchPose)], cues: [cue(9, 'jaw-contact'), cue(14, 'forepaw-land')],
    travel: [[0, [0, 0, 0]], [5, [0, 0, .13]], [10, [0, 0, .77]], [16, [0, 0, 1.12]]] }),
  defineClip({ id: 'attack-recovery', label: 'Attack recovery', frames: 24, keys: [key(0, catchPose), key(5, { ...catchPose, jaw: joint(0, 0, 0, .29) }),
    key(14, stance({ rise: -.079, pitch: .095, paws: { 'hind-left': [.082, .12] } }, { head: joint(0, .01, .04, .19), ...ears(.30) })), key(24, ready)], cues: [cue(21, 'guard-ready')] }),
  defineClip({ id: 'heavy-stagger', label: 'Heavy stagger', frames: 26, keys: [key(0, ready), key(4, flinch),
    key(10, stance({ rise: -.06, pitch: -.31, roll: -.19, slide: -.19, paws: { 'fore-right': [.19, .10], 'hind-right': [.09, -.19] } }, { jaw: joint(0, 0, 0, .35), ...ears(.45), tail: joint(0, 0, 0, -.45, -.40) })),
    key(16, stance({ rise: -.18, pitch: .099, roll: .17, slide: -.14 }, { head: joint(0, 0, 0, .31, .28) })), key(26, ready)],
    cues: [cue(4, 'heavy-hit'), cue(16, 'bracing-paw')], travel: [[0, [0, 0, 0]], [19, [-.41, 0, -.30]]] }),
  defineClip({ id: 'knockdown', label: 'Knockdown', frames: 26, keys: [key(0, ready), key(5, flinch), key(11, folded(-.11, .44, -.25)),
    key(18, folded(-.21, 1.04, .13)), key(26, down)], cues: [cue(18, 'ground-impact')], travel: [[0, [0, 0, 0]], [18, [.67, 0, -.34]]] }),
  defineClip({ id: 'get-up', label: 'Get up', frames: 31, keys: [key(0, down), key(10, folded(-.09, .64, .23)),
    key(13, stance({ rise: -.12, pitch: .27, roll: .38, paws: { 'fore-left': [0, .26], 'fore-right': [.13, 0] } }, { ...ears(.73) })),
    key(16, stance({ rise: -.34, pitch: .21, roll: .14, paws: sleepPaws }, { ...ears(.72) })),
    key(24, low), key(31, ready)], cues: [cue(16, 'front-paws-brace'), cue(28, 'feet-set')] }),
  defineClip({ id: 'defeat', label: 'Defeat', frames: 36, keys: [key(0, ready), key(7, flinch), key(15, folded(-.17, .79, -.14)),
    key(25, down), key(36, folded(-.34, 1.34, .12))], cues: [cue(25, 'ground-impact'), cue(36, 'rest-hold')] }),
];
