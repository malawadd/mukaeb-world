import { cue, defineClip, joint, key, type Pose } from '../model';
import { shardbackAnkle, shardbackHeight, shardbackHipX, shardbackLegs, shardbackSpread, solveShardbackLeg } from './shardbackRig';

type Foot = readonly [lift: number, advance: number, spread?: number];
type FootMap = Partial<Record<typeof shardbackLegs[number]['id'], Foot>>;
type Posture = { rise?: number; pitch?: number; yaw?: number; roll?: number; slide?: number; feet?: FootMap };

function stance({ rise = 0, pitch = 0, yaw = 0, roll = 0, slide = 0, feet = {} }: Posture = {}, detail: Pose = {}): Pose {
  const pose: Record<string, ReturnType<typeof joint>> = { body: joint(0, rise, slide, pitch, yaw, roll), ...detail };
  const sin = Math.sin(pitch), cos = Math.cos(pitch), leanSin = Math.sin(roll), leanCos = Math.cos(roll);
  for (const leg of shardbackLegs) {
    const [lift, advance, extend = 0] = feet[leg.id] ?? [0, 0, 0];
    const up = shardbackAnkle + lift - shardbackHeight - rise;
    const ahead = leg.z + leg.stride + advance - slide;
    const beforeRoll = up * cos + ahead * sin;
    const across = leg.sign * (shardbackHipX + shardbackSpread + extend);
    const localY = beforeRoll * leanCos - across * leanSin;
    const localX = across * leanCos + beforeRoll * leanSin - leg.sign * shardbackHipX;
    const localZ = ahead * cos - up * sin - leg.z;
    const [a, b, turn] = solveShardbackLeg(leg.sign, localY, localX, localZ);
    const [restA, restB, restYaw] = solveShardbackLeg(leg.sign, shardbackAnkle - shardbackHeight, leg.sign * shardbackSpread, leg.stride);
    pose[leg.id] = joint(0, 0, 0, 0, turn - restYaw, a - restA);
    pose[leg.id + '-knee'] = joint(0, 0, 0, 0, 0, b - restB);
    pose[leg.id + '-paw'] = joint(0, 0, 0, -pitch, 0, restA + restB - a - b - roll);
  }
  return pose;
}

const antennae = (left: number, right = left): Pose => ({
  'antenna-left': joint(0, 0, 0, left, -.10 * left),
  'antenna-right': joint(0, 0, 0, right, .10 * right),
  'antenna-tip-left': joint(0, 0, 0, -.27 * left),
  'antenna-tip-right': joint(0, 0, 0, -.27 * right),
});
const shut: Pose = { 'shutter-left': joint(0, -.14), 'shutter-right': joint(0, -.14) };
const idle = stance();
const low = stance({ rise: -.18, pitch: .16, slide: -.04 }, {
  head: joint(0, -.035, .045, .32), shell: joint(0, -.04, 0, -.12), ...antennae(.32, .36),
});
const alert = stance({ rise: -.02, pitch: -.12 }, {
  head: joint(0, .02, .052, -.17), shell: joint(0, .032, 0, -.09), ...antennae(-.22, -.30),
});
const raise = stance({ rise: -.104, pitch: -.10, slide: -.06 }, {
  head: joint(0, -.007, .065, .17), shell: joint(0, .29, -.08, -.36),
  mantle: joint(0, .02, -.046, -.08), ...antennae(-.70, -.65),
});
const warn = { ...raise, shell: joint(0, .34, -.084, -.44), head: joint(0, -.02, .07, .15), ...antennae(-.87, -.79) };
const chargeEnd = stance({ rise: -.12, pitch: .26, slide: .16, feet: {
  'front-left': [0, .24], 'front-right': [.09, .33], 'middle-left': [.048, -.13], 'back-right': [0, -.22],
} }, { head: joint(0, .009, .09, .13), shell: joint(0, .13, .036, .15), mantle: joint(0, 0, .08, .14), ...antennae(-.50, -.44) });
const kickback = stance({ rise: -.17, pitch: -.30, slide: -.064, feet: {
  'front-left': [.15, .18], 'front-right': [.16, .17], 'back-left': [0, -.22], 'back-right': [0, -.23],
} }, { head: joint(0, -.069, -.19, .48), shell: joint(0, .16, -.028, -.30), mantle: joint(0, 0, -.071, -.16), ...antennae(.58, .73) });
const stunned = stance({ rise: -.23, pitch: .13, slide: -.11 }, {
  head: joint(0, -.044, -.09, .32), shell: joint(0, -.04, -.045, .12), ...antennae(.66, .78), ...shut,
});

function curled(rise: number, pitch = 0, roll = 0): Pose {
  const pose: Record<string, ReturnType<typeof joint>> = {
    body: joint(0, rise, 0, pitch, 0, roll), head: joint(0, -.11, -.315, .38),
    shell: joint(0, -.11, .08, .10), mantle: joint(0, -.027, .08, .12), ...antennae(1.2, 1.09), ...shut,
  };
  for (const { id, sign } of shardbackLegs) {
    pose[id] = joint(0, -.03, 0, 0, 0, sign * -.65);
    pose[id + '-knee'] = joint(0, 0, 0, 0, 0, sign * -.88);
    pose[id + '-paw'] = joint(0, 0, 0, 0, 0, sign * .81);
  }
  return pose;
}

const sleeping = (breath = 0) => {
  const feet: FootMap = {};
  shardbackLegs.forEach(({ id }) => { feet[id] = [0, 0, -.28]; });
  return stance({ rise: -.289 + breath, pitch: .075, feet }, {
    head: joint(0, -.018, -.157, .30), shell: joint(0, -.065, .035, .11),
    mantle: joint(0, -.028, .019, .018), ...antennae(.80, .75), ...shut,
  });
};
const tucked = curled(.018);
const downed = curled(.285, .18, 1.35);
const flinch = stance({ rise: -.098, pitch: -.13, roll: -.17, slide: -.08, feet: { 'front-left': [.13, -.16] } }, {
  head: joint(.06, -.043, -.058, -.19, .30), shell: joint(0, .04, -.02, -.13, 0, .12),
  mantle: joint(0, .033, 0, -.10, 0, .10), ...antennae(.67, .37),
});

function gaitPose(t: number, distance: number, durationDown: number, height: number, rushing = false): Pose {
  const phase = t % 1, feet: FootMap = {};
  for (const [index, leg] of shardbackLegs.entries()) {
    const at = (phase + 1 - (index % 2) * .5) % 1;
    const swing = Math.max(0, (at - durationDown) / (1 - durationDown));
    const reach = distance * durationDown / 2;
    const advance = at <= durationDown ? reach - at * distance : (swing * 2 - 1) * reach;
    feet[leg.id] = [height * Math.sin(Math.PI * swing), advance, swing ? .037 * Math.sin(Math.PI * swing) : 0];
  }
  const rock = Math.cos(Math.PI * 2 * phase), bob = Math.cos(Math.PI * 4 * phase);
  return stance({ rise: -.09 + .03 * bob, pitch: (rushing ? .165 : .035) + rock * .043, roll: rock * -.055, feet }, {
    head: joint(0, 0, rushing ? .061 : .016, -.023 - .072 * rock),
    shell: joint(0, rushing ? .13 + .04 * bob : .017 + .02 * bob, -.03, rock * .095, 0, rock * .078),
    mantle: joint(0, 0, -.018, -.043 * bob, 0, .050 * rock),
    ...antennae(rock * .19 + (rushing ? -.5 : .11), -rock * .16 + (rushing ? -.48 : .07)),
  });
}

function gait(id: string, label: string, frames: number, distance: number, durationDown: number, height: number, rushing = false) {
  return defineClip({
    id, label, frames, playback: 'loop',
    keys: Array.from({ length: frames / 2 + 1 }, (_, i) => key(i * 2, gaitPose(i * 2 / frames, distance, durationDown, height, rushing))),
    cues: [cue(0, 'first-tripod-plant'), cue(frames / 2, 'second-tripod-plant')],
    travel: [[0, [0, 0, 0]], [frames, [0, 0, distance]]],
  });
}

function scrape(left: boolean, lift: number): Pose {
  const feet: FootMap = {};
  feet[left ? 'front-left' : 'front-right'] = [lift, lift > 0 ? .25 : -.14];
  return stance({ rise: -.11, pitch: .21, feet }, {
    head: joint(0, -.019, .035, .30, left ? .13 : -.13),
    shell: joint(0, 0, 0, -.11, 0, left ? -.11 : .10), ...antennae(.45, .59),
  });
}

export const shardbackClips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 56, playback: 'loop', keys: [key(0, idle),
    key(18, stance({ rise: .022 }, { head: joint(0, .008, 0, -.056), shell: joint(0, .014), ...antennae(-.23, -.06) })),
    key(39, stance({ rise: -.019 }, { head: joint(0, -.01, .017, .049), shell: joint(0, -.015, 0, .037), ...antennae(.20, .34) })),
    key(56, idle)] }),
  defineClip({ id: 'alert', label: 'Alert', frames: 27, keys: [key(0, idle),
    key(6, { ...alert, head: joint(-.02, .03, .039, -.24, -.36), ...antennae(-.59, -.12) }),
    key(14, { ...alert, head: joint(.018, 0, .043, -.14, .31), ...antennae(-.20, -.42) }), key(27, alert)], cues: [cue(6, 'antennae-prick')] }),
  defineClip({ id: 'turn', label: 'Turn in place', frames: 34, keys: [key(0, idle),
    key(8, stance({ yaw: .19, feet: { 'front-left': [.12, .16], 'middle-right': [.08, -.14], 'back-left': [.09, .13] } }, { head: joint(0, 0, 0, 0, .42) })),
    key(15, stance({ yaw: .76, rise: -.055 }, { shell: joint(0, .02, 0, -.05, -.17) })),
    key(23, stance({ yaw: 1.22, feet: { 'front-right': [.12, .13], 'middle-left': [.08, -.12], 'back-right': [.08, -.14] } }, { shell: joint(0, .04, 0, -.11, -.20) })),
    key(34, stance({ yaw: Math.PI / 2 }))], cues: [cue(15, 'first-tripod-plant'), cue(29, 'second-tripod-plant')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 35, keys: [key(0, idle), key(11, low),
    key(21, { ...sleeping(.05), 'shutter-right': joint(0, -.08), 'shutter-left': joint(0, -.09) }), key(35, sleeping())], cues: [cue(26, 'carapace-settles')] }),
  defineClip({ id: 'sleep', label: 'Sleep', frames: 80, playback: 'loop', keys: [key(0, sleeping()), key(37, sleeping(.020)), key(80, sleeping())] }),
  defineClip({ id: 'wake', label: 'Wake', frames: 37, keys: [key(0, sleeping()), key(6, { ...sleeping(.012), ...antennae(.26, .72) }),
    key(17, { ...low, head: joint(0, .062, .09, .44), mouth: joint(0, 0, 0, .45) }),
    key(26, { ...alert, shell: joint(0, .10, -.019, -.15), ...antennae(-.60, -.52) }), key(37, idle)], cues: [cue(17, 'jaw-stretch')] }),
  defineClip({ id: 'feed', label: 'Graze and chew', frames: 36, playback: 'loop', keys: [key(0, low),
    key(6, { ...low, head: joint(0, .066, .129, .55), mouth: joint(0, 0, 0, .28) }),
    key(11, { ...low, head: joint(0, .061, .126, .55), mouth: joint(0, 0, 0, 0), ...antennae(.78, .71) }),
    key(18, { ...low, mouth: joint(0, 0, 0, .28), head: joint(0, .041, .039, .44, .08) }),
    key(22, { ...low, head: joint(0, .025, .067, .42, -.07) }),
    key(28, { ...low, mouth: joint(0, 0, 0, .16) }), key(36, low)], cues: [cue(11, 'graze-contact'), cue(22, 'chew')] }),
  defineClip({ id: 'startle', label: 'Startled brace', frames: 27, keys: [key(0, idle),
    key(5, stance({ rise: -.13, pitch: -.22, roll: -.21, slide: -.15, feet: { 'front-left': [.12, -.10], 'middle-right': [.09, -.10] } }, {
      head: joint(0, -.075, -.16, -.071), shell: joint(0, .21, -.05, -.39, 0, .21), ...antennae(.96, .80),
    })), key(14, low), key(27, alert)], cues: [cue(5, 'shell-flare'), cue(14, 'brace')] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 16, keys: [key(0, idle), key(4, flinch), key(9, { ...flinch, mantle: joint(0, 0, 0, -.13, 0, -.14) }),
    key(16, alert)], cues: [cue(4, 'hit-reaction')] }),
  defineClip({ id: 'recover', label: 'Recover stance', frames: 24, keys: [key(0, flinch),
    key(10, stance({ rise: -.12, pitch: .08, roll: .13, feet: { 'middle-right': [.09, .12] } }, { ...antennae(.28, .47), shell: joint(0, .02, -.046, .14, 0, -.18) })),
    key(24, idle)], cues: [cue(17, 'middle-foot-plant')] }),
  defineClip({ id: 'signal', label: 'Antenna signal', frames: 32, keys: [key(0, idle),
    key(8, { ...alert, ...antennae(-.92, .36), head: joint(0, .01, .04, -.29, -.18) }),
    key(14, { ...alert, ...antennae(.31, -.86), head: joint(0, .02, .03, -.18, .14) }),
    key(21, { ...alert, ...antennae(-.73, -.77), shell: joint(0, .11, -.04, -.15) }), key(32, idle)], cues: [cue(8, 'signal-left'), cue(14, 'signal-right')] }),
  gait('heavy-walk', 'Heavy walk', 36, .63, .68, .11),
  gait('short-pursuit', 'Short pursuit', 22, .94, .58, .15, true),
  defineClip({ id: 'den-scrape', label: 'Den scrape', frames: 32, playback: 'loop', keys: [
    key(0, scrape(true, .18)), key(7, scrape(true, 0)), key(15, scrape(false, .15)), key(21, scrape(false, 0)), key(32, scrape(true, .18)),
  ], cues: [cue(7, 'left-foot-scrape'), cue(21, 'right-foot-scrape')] }),
  defineClip({ id: 'shell-raise', label: 'Shell raise', frames: 29, keys: [key(0, alert),
    key(7, { ...low, shell: joint(0, .03, 0, .08), ...antennae(.13, .08) }),
    key(14, raise), key(23, warn), key(29, warn)], cues: [cue(14, 'shell-warning'), cue(23, 'charge-ready')] }),
  defineClip({ id: 'charge', label: 'Charge', frames: 20, keys: [
    key(0, warn), key(4, gaitPose(.11, .93, .58, .15, true)), key(7, gaitPose(.29, .93, .58, .15, true)),
    key(10, gaitPose(.50, .93, .58, .15, true)), key(14, gaitPose(.73, .93, .58, .15, true)), key(20, chargeEnd),
  ], cues: [cue(4, 'charge-release'), cue(10, 'second-tripod-plant'), cue(20, 'charge-brace')],
    travel: [[0, [0, 0, 0]], [4, [0, 0, .13]], [12, [0, 0, 1.19]], [20, [0, 0, 2.60]]] }),
  defineClip({ id: 'impact', label: 'Charge impact', frames: 20, keys: [key(0, chargeEnd),
    key(4, { ...chargeEnd, head: joint(0, .024, .147, .24), shell: joint(0, .10, .11, .28), mantle: joint(0, 0, .113, .31) }),
    key(8, kickback), key(14, { ...stunned, mantle: joint(0, .074, .034, .28) }), key(20, stunned)],
    cues: [cue(4, 'shell-impact'), cue(8, 'recoil'), cue(14, 'feet-brace')], travel: [[0, [0, 0, 0]], [4, [0, 0, .21]], [12, [0, 0, .04]]] }),
  defineClip({ id: 'charge-recovery', label: 'Charge recovery', frames: 35, keys: [key(0, stunned),
    key(12, { ...low, ...antennae(.74, .45), shell: joint(0, 0, -.06, -.19) }),
    key(24, { ...alert, shell: joint(0, .08, 0, -.16), mantle: joint(0, 0, 0, .14) }), key(35, idle)], cues: [cue(29, 'guard-ready')] }),
  defineClip({ id: 'shell-tuck', label: 'Tuck into shell', frames: 20, keys: [
    key(0, idle), key(6, low), key(10, curled(.16, .085)), key(13, curled(.10, .14)), key(20, tucked),
  ], cues: [cue(13, 'legs-fold'), cue(20, 'shell-tucked')] }),
  defineClip({ id: 'roll', label: 'Roll', frames: 34, keys: [
    key(0, tucked), key(5, curled(.23, .46)), key(11, curled(.53, 1.62)), key(18, curled(.79, 3.13)),
    key(22, curled(.75, 4.11)), key(24, curled(.50, 4.60)), key(30, curled(.19, 5.88)), key(34, curled(.018, Math.PI * 2)),
  ], cues: [cue(5, 'roll-push'), cue(18, 'shell-ground-contact'), cue(34, 'roll-stop')],
    travel: [[0, [0, 0, 0]], [9, [0, 0, .51]], [21, [0, 0, 1.70]], [34, [0, 0, 2.49]]] }),
  defineClip({ id: 'unroll', label: 'Unroll', frames: 25, keys: [
    key(0, tucked), key(6, curled(.16, .26)),
    key(9, stance({ rise: .019, pitch: .18, feet: { 'front-left': [.09, .11], 'front-right': [.07, .09] } }, { head: joint(0, -.034, -.14, .27) })),
    key(13, { ...low, shell: joint(0, .13, .016, -.24) }), key(25, idle),
  ], cues: [cue(13, 'front-feet-return'), cue(21, 'all-feet-set')] }),
  defineClip({ id: 'knockback', label: 'Knockback', frames: 30, keys: [
    key(0, alert), key(5, flinch), key(8, curled(.31, -.25, .32)), key(11, curled(.32, -.38, .48)),
    key(18, curled(.30, -.10, 1.11)), key(30, downed),
  ], cues: [cue(5, 'heavy-hit'), cue(21, 'side-impact')], travel: [[0, [0, 0, 0]], [16, [.57, 0, -.7]], [27, [.82, 0, -1.11]]] }),
  defineClip({ id: 'downed-hold', label: 'Downed hold', frames: 72, playback: 'hold', keys: [key(0, downed), key(72, downed)] }),
  defineClip({ id: 'righting', label: 'Right itself', frames: 37, keys: [
    key(0, downed), key(7, curled(.30, .24, 1.49)), key(15, curled(.31, .13, .99)), key(18, curled(.43, .17, .57)),
    key(22, stance({ rise: -.12, pitch: .10, roll: .19 }, { ...antennae(.68), head: joint(0, -.035, -.02, .25) })),
    key(29, low), key(37, idle),
  ], cues: [cue(15, 'rock-forward'), cue(22, 'first-legs-brace'), cue(31, 'all-feet-set')] }),
  defineClip({ id: 'defeat', label: 'Defeat', frames: 41, keys: [
    key(0, alert), key(6, flinch), key(10, curled(.41, -.21, .43)), key(13, curled(.30, -.23, .69)),
    key(24, downed), key(41, curled(.31, .17, 1.57)),
  ], cues: [cue(6, 'heavy-hit'), cue(24, 'collapse'), cue(41, 'rest-hold')] }),
];
