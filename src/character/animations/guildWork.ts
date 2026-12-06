import type { GuildCostume } from '../rig/guildCostume';
import { defineClip, FPS, joint, key, sampleClip, type Pose } from './model';

const length = 8 * FPS;
const clerkScale = .82;

function palm(side: 'left' | 'right', x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) {
  const restX = side === 'left' ? -1.15 : 1.15;
  return joint(x / clerkScale - restX, y / clerkScale - .98, z / clerkScale - .4, pitch, yaw, roll);
}

const right = (x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => palm('right', x, y, z, pitch, yaw, roll);
const left = (x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) => palm('left', x, y, z, pitch, yaw, roll);

const readingDeed: Pose = {
  body: joint(0, -.025, .026, .09, -.03, .026), leftHand: left(.04, 1.035, .86, .12),
  rightHand: right(.59, 1.11, .74, .05, 0, .15), face: 'focused',
};
const stampUp: Pose = { ...readingDeed, body: joint(.03, .018, .025, -.05, -.065, .043),
  rightHand: right(.55, 1.57, .87, -.13, .02, .018) };
const stampDown: Pose = { ...readingDeed, body: joint(0, -.078, .064, .19, -.075, .05),
  rightHand: right(.55, 1.073, .856), faceReaction: { expression: 'effort', blink: .35 } };

const checkingMap: Pose = {
  body: joint(-.055, -.037, .055, .125, .1, -.05), leftHand: left(-.13, 1.06, .97, -.1, .09, -.18),
  rightHand: right(.48, 1.22, .78, -.35, .14, -.18), face: 'focused',
};
function markingMap(x: number, z: number, y = 1.111): Pose {
  return { ...checkingMap, body: joint((x - .34) * .21, -.063, .079, .178, x * -.19, -.034),
    rightHand: right(x - .012, y, z - .042, .06, -.06, -.1), faceReaction: { brow: .34 } };
}

const pickingHorn: Pose = {
  body: joint(.03, -.07, .01, .12, -.10, -.049), leftHand: left(-.75, .88, .36),
  rightHand: right(.83, .86, .60, -.01, -.1, .07), face: 'neutral',
};
const calling: Pose = {
  body: joint(-.025, .045, -.024, -.067, .075, -.075), leftHand: left(-.82, 1.20, .52, -.09, -.18, -.3),
  rightHand: right(.07, 1.52, .74, -.08, -.12, .04), faceReaction: { mouth: .84, brow: .48 },
};
const callPoint: Pose = { ...calling, body: joint(-.065, .054, 0, -.029, .13, .06),
  leftHand: left(-1.07, 1.82, .70, -.14, -.29, -.64), rightHand: right(.27, 1.33, .67, -.20, .05, -.28),
  faceReaction: { mouth: .48, brow: .7 } };

const readingLedger: Pose = {
  body: joint(-.081, -.052, .024, .12, .036, -.069), leftHand: left(-.63, 1.035, .95, .05, .11, .13),
  rightHand: right(.48, 1.13, .77, .06, .04, -.11), face: 'focused',
};
const takingCoin: Pose = { ...readingLedger, body: joint(.05, -.061, .069, .15, -.08, .035),
  rightHand: right(.602, 1.056, .801, .19, -.08, .095) };
const carryingCoin: Pose = { ...readingLedger, rightHand: right(.13, 1.29, .89, -.37, .16, -.23) };
const stackingCoin: Pose = { ...readingLedger, body: joint(-.12, -.049, .05, .135, .09, -.09),
  rightHand: right(-.438, 1.062, .801, .11, -.13, -.23) };

const workClips = {
  registrar: defineClip({ id: 'guild-stamp', label: 'Stamp deeds', frames: length, playback: 'loop', keys: [
    key(0, readingDeed), key(26, { ...readingDeed, leftHand: left(.19, 1.05, .94, .10, 0, -.22) }),
    key(36, { ...readingDeed, rightHand: right(.55, 1.10, .88) }), key(50, stampUp), key(56, stampUp),
    key(60, stampDown), key(63, stampDown), key(72, { ...readingDeed, rightHand: right(.55, 1.30, .91) }),
    key(84, { ...stampUp, rightHand: right(.55, 1.50, .87) }), key(91, stampUp), key(96, stampDown), key(101, stampDown),
    key(115, { ...readingDeed, rightHand: right(.68, 1.18, .813, -.07, .06), leftHand: left(.37, 1.06, .89) }),
    key(132, { ...readingDeed, rightHand: right(.76, 1.08, .71), leftHand: left(-.26, 1.18, .84, -.16, 0, -.35), face: 'happy' }),
    key(152, { body: joint(.02, -.008, .008, .034, .065), face: 'happy' }), key(length, readingDeed),
  ] }),
  directory: defineClip({ id: 'guild-map', label: 'Mark a route', frames: length, playback: 'loop', keys: [
    key(0, checkingMap), key(17, { ...checkingMap, body: joint(-.073, -.057, .08, .105, -.16, -.09) }),
    key(31, markingMap(.18, .81, 1.24)), key(42, markingMap(.16, .82)), key(52, markingMap(.24, .89)),
    key(64, markingMap(.39, .88)), key(72, markingMap(.49, .974)), key(79, markingMap(.49, .96, 1.24)),
    key(98, { ...checkingMap, body: joint(.05, -.06, .07, .16, -.19, .076),
      leftHand: left(-.06, 1.08, .86, .08, .03, .21), rightHand: right(.59, 1.24, .78, .10, -.05, -.35) }),
    key(113, markingMap(.34, .779)), key(128, markingMap(.33, .775, 1.23)),
    key(151, { ...checkingMap, body: joint(.021, .013, .021, -.052, .16, .05), face: 'happy' }),
    key(174, { ...checkingMap, face: 'happy' }), key(length, checkingMap),
  ] }),
  crier: defineClip({ id: 'guild-call', label: 'Call a new trade', frames: length, playback: 'loop', keys: [
    key(0, {}), key(24, { body: joint(.02, -.015, 0, .06, -.084, -.031), face: 'focused' }),
    key(37, pickingHorn), key(49, { ...pickingHorn, body: joint(.02, 0, 0, .035, -.12), rightHand: right(.41, 1.2, .72, -.18, -.08) }),
    key(61, calling), key(76, { ...calling, body: joint(-.019, .064, -.033, -.103, .13, -.058),
      leftHand: left(-.88, 1.36, .65, -.15, -.04, -.41), faceReaction: { mouth: 1, brow: .62 } }),
    key(86, { ...calling, rightHand: right(.082, 1.47, .76, -.052, -.19, .09), faceReaction: { mouth: .75, brow: .45 } }),
    key(101, callPoint), key(113, { ...callPoint, leftHand: left(-1.04, 1.67, .79, -.114, -.08, -.42), face: 'happy' }),
    key(129, { ...pickingHorn, rightHand: right(.54, 1.12, .68, -.12, -.05), face: 'happy' }),
    key(141, pickingHorn), key(158, { body: joint(.013, .014, 0, -.03, .13, -.045), face: 'happy' }),
    key(length, {}),
  ] }),
  comptroller: defineClip({ id: 'guild-count', label: 'Count and record coins', frames: length, playback: 'loop', keys: [
    key(0, readingLedger), key(21, takingCoin), key(32, carryingCoin), key(43, stackingCoin),
    key(51, { ...stackingCoin, rightHand: right(-.38, 1.17, .815, .1, 0, -.17) }),
    key(62, takingCoin), key(72, carryingCoin), key(82, stackingCoin),
    key(91, { ...stackingCoin, body: joint(-.056, -.082, .057, .22, -.04, -.069), rightHand: right(-.34, 1.18, .82) }),
    key(102, takingCoin), key(113, carryingCoin), key(124, stackingCoin),
    key(139, { ...readingLedger, leftHand: left(-.44, 1.17, .9, -.12), rightHand: right(-.08, 1.07, .96, -.013, .11, -.16) }),
    key(158, { ...readingLedger, body: joint(-.04, .009, .036, -.045, .105, -.028), face: 'happy' }), key(length, readingLedger),
  ] }),
} satisfies Record<GuildCostume, ReturnType<typeof defineClip>>;

export type GuildWorkEvent = 'stamp' | 'mark' | 'call' | 'coin';
type Activity = { offset: number; still: number; toolRanges: readonly (readonly [number, number])[];
  kind: GuildWorkEvent; beats: readonly number[]; hold: number; samples: readonly number[] };
const activities = {
  registrar: { offset: 0, still: 50, toolRanges: [[36, 131]], kind: 'stamp', beats: [60, 96], hold: 9,
    samples: [0, 26, 36, 50, 60, 72, 91, 96, 115, 132, 152, 180] },
  directory: { offset: 41, still: 52, toolRanges: [[28, 142]], kind: 'mark', beats: [42, 52, 64, 72, 113], hold: 7,
    samples: [0, 17, 31, 42, 52, 64, 72, 79, 98, 113, 128, 151, 174] },
  crier: { offset: 91, still: 76, toolRanges: [[37, 142]], kind: 'call', beats: [61, 101], hold: 18,
    samples: [0, 24, 37, 49, 61, 76, 86, 101, 113, 129, 141, 158] },
  comptroller: { offset: 137, still: 32, toolRanges: [[21, 45], [62, 84], [102, 125]], kind: 'coin', beats: [43, 82, 124], hold: 9,
    samples: [0, 21, 32, 43, 51, 62, 72, 82, 91, 102, 113, 124, 139, 158, 178] },
} satisfies Record<GuildCostume, Activity>;

export function guildWorkHoldsTool(role: GuildCostume, frame: number) {
  return activities[role].toolRanges.some(([start, end]) => frame >= start && frame < end);
}

export function guildWorkAtFrame(role: GuildCostume, frame: number, reduced = false) {
  const activity = activities[role];
  const count = activity.beats.filter((beat) => beat <= frame).length;
  const age = frame - (activity.beats[count - 1] ?? -Infinity);
  return { frame, progress: frame / length, tool: guildWorkHoldsTool(role, frame),
    event: !reduced && age < activity.hold ? activity.kind : null,
    pulse: reduced ? 0 : Math.max(0, 1 - age / activity.hold), count: reduced ? 0 : count };
}

export function guildWorkBeat(role: GuildCostume, elapsed: number, reduced: boolean) {
  const activity = activities[role];
  const frame = reduced ? activity.still : (Math.max(0, elapsed) * FPS + activity.offset) % length;
  return guildWorkAtFrame(role, frame, reduced);
}

export function guildCallCycle(elapsed: number) {
  const { beats, offset, hold } = activities.crier;
  const fullFrame = Math.max(0, elapsed) * FPS + offset;
  const frame = fullFrame % length;
  const end = beats[beats.length - 1] + hold + 5;
  return frame >= beats[0] && frame < end ? Math.floor(fullFrame / length) : null;
}

export function sampleGuildWork(role: GuildCostume, frame: number) {
  return sampleClip(workClips[role], frame);
}

export const guildWorkSpriteFrames = (role: GuildCostume): readonly number[] => activities[role].samples;

export function guildWorkSpriteRow(role: GuildCostume, elapsed: number, reduced: boolean) {
  const { frame, tool } = guildWorkBeat(role, elapsed, reduced);
  const frames = guildWorkSpriteFrames(role);
  let best = 0, gap = Infinity;
  for (const [index, sample] of frames.entries()) {
    const distance = Math.min(Math.abs(sample - frame), length - Math.abs(sample - frame));
    if (distance >= gap || guildWorkHoldsTool(role, sample) !== tool) continue;
    best = index;
    gap = distance;
  }
  return best;
}
