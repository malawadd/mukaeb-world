import { cue, defineClip, joint, key, type Pose } from '../model';

function wings(stroke: number, fold = 0, unequal = 0): Pose {
  return {
    leftWing: joint(0, 0, 0, -.10 * stroke, -fold, -stroke - unequal),
    rightWing: joint(0, 0, 0, -.10 * stroke, fold, stroke - unequal),
    leftTip: joint(0, 0, 0, 0, -.73 * fold, -.63 * (stroke + unequal)),
    rightTip: joint(0, 0, 0, 0, .73 * fold, .63 * (stroke - unequal)),
  };
}

function forks(spread = 0, tilt = 0, elevator = 0): Pose {
  return {
    leftTail: joint(0, 0, 0, elevator, -spread + tilt, -.32 * tilt),
    rightTail: joint(0, 0, 0, elevator, spread + tilt, -.32 * tilt),
  };
}

function talons(tuck: number, stride = 0): Pose {
  return {
    leftLeg: joint(0, tuck * .031, stride * .04, -1.16 * tuck + stride * .39, 0, .08 * tuck),
    rightLeg: joint(0, tuck * .031, -stride * .04, -1.16 * tuck - stride * .39, 0, -.08 * tuck),
  };
}

function lids(closure: number): Pose {
  return { leftLid: joint(0, -closure), rightLid: joint(0, -closure) };
}

function planted(offset: number): Pose {
  return { leftLeg: joint(0, offset), rightLeg: joint(0, offset) };
}

function flight(height: number, stroke: number, pitch = -.12, bank = 0, fold = .02): Pose {
  return {
    body: joint(0, height, 0, pitch, 0, bank), head: joint(0, 0, 0, -pitch * .65, 0, -bank * .50),
    ...wings(stroke, fold, bank * .33), ...forks(.10 + Math.abs(bank) * .15, bank * -.43, -pitch * .23), ...talons(.78),
  };
}

const perch: Pose = {
  body: joint(0, -.105, -.035, -.05), head: joint(0, 0, 0, -.06),
  ...wings(.10, 1.13), ...forks(-.13, 0, -.07),
};
const alert: Pose = {
  ...perch, body: joint(0, -.065, -.048, -.15), head: joint(0, .038, .012, -.10),
  ...wings(.12, .98), ...forks(.02, 0, .08),
};
const roost: Pose = {
  ...perch, body: joint(0, -.159, -.045, -.02), head: joint(0, -.059, -.125, -.25, -1.06, -.24),
  ...wings(.10, 1.18), ...forks(-.17, 0, -.15), ...talons(.38), ...lids(.107),
};
const nibble: Pose = {
  ...perch, body: joint(0, -.134, .084, .14), head: joint(0, -.062, .033, .43),
  jaw: joint(0, 0, 0, -.17), ...forks(-.08, 0, .12), ...planted(.06),
};
const peck: Pose = {
  ...nibble, body: joint(0, -.155, .11, .21), head: joint(0, -.052, .09, .98),
  jaw: joint(0, 0, 0, -.04), ...forks(-.061, 0, .20), ...planted(.097),
};
const glide = flight(.91, .075, -.13);
const glideUp = flight(.97, .085, -.165);
const flapCenter = flight(1.02, .11, -.12);
const flapUp = flight(.98, .74, -.195, 0, -.04);
const flapDown = flight(1.064, -.43, -.087, 0, -.05);
const dive = flight(.89, .18, .64, 0, .35);
const brake: Pose = { ...flight(.67, .52, -.60, 0, -.13), ...forks(.42, 0, -.27), ...talons(.21) };
const recoil: Pose = {
  ...perch, body: joint(.03, -.019, -.162, -.20, -.12, .12), head: joint(0, -.044, -.054, .21, .29, -.16),
  ...wings(.17, 1.08, .06), ...forks(.084, .16, .14), ...lids(.107),
};
const preen: Pose = {
  ...perch, head: joint(-.134, -.052, -.12, .58, -1.25, -.18),
  jaw: joint(0, 0, 0, -.12), ...wings(.28, .91, -.14), ...forks(-.13, .09, -.09),
};

function thermal(side: number) {
  return defineClip({ id: side < 0 ? 'thermal-bank-left' : 'thermal-bank-right',
    label: side < 0 ? 'Thermal bank left' : 'Thermal bank right', frames: 39, keys: [
      key(0, glide), key(8, flight(.97, .20, -.16, side * .32)),
      key(19, flight(1.19, .18, -.13, side * .71, -.03)), key(27, flight(1.13, .12, -.19, side * .51)),
      key(39, glideUp),
    ], cues: [cue(19, 'bank-apex')], travel: [
      [0, [0, 0, 0]], [13, [side * .28, .10, .60]], [26, [side * .88, .25, 1.12]], [39, [side * 1.77, .38, 1.52]],
    ],
  });
}

export const ridgeKiteClips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 56, playback: 'loop', keys: [
    key(0, perch), key(15, { ...perch, head: joint(0, .02, .013, -.05, -.23) }),
    key(28, { ...perch, ...forks(-.09, .13, -.10), head: joint(0, .02, .012, -.13, .25) }),
    key(41, { ...perch, body: joint(0, -.095, -.035, -.08) }), key(56, perch),
  ] }),
  defineClip({ id: 'alert', label: 'Ridge scan', frames: 31, keys: [
    key(0, perch), key(7, alert), key(15, { ...alert, head: joint(0, .03, .018, -.065, .52) }),
    key(24, { ...alert, head: joint(0, .023, .018, -.065, -.38) }), key(31, alert),
  ], cues: [cue(7, 'head-raise')] }),
  defineClip({ id: 'turn', label: 'Perch turn', frames: 24, keys: [
    key(0, perch), key(5, { ...alert, head: joint(0, 0, 0, -.08, .48), ...talons(.13, .64) }),
    key(12, { ...perch, body: joint(0, -.058, -.037, -.07, .54), ...wings(.01, .97), ...talons(.14, -.49) }),
    key(24, { ...perch, body: joint(0, -.105, -.035, -.05, 1.05) }),
  ], cues: [cue(12, 'talon-plant')] }),
  defineClip({ id: 'settle', label: 'Settle to roost', frames: 43, keys: [
    key(0, perch), key(12, { ...perch, ...wings(.19, 1.16), ...forks(-.14) }),
    key(28, { ...roost, ...lids(.058) }), key(43, roost),
  ], cues: [cue(33, 'eyes-shut')] }),
  defineClip({ id: 'sleep', label: 'Roost sleep', frames: 72, playback: 'loop', keys: [
    key(0, roost), key(32, { ...roost, body: joint(0, -.142, -.046, -.041), ...forks(-.174, 0, -.13) }),
    key(53, { ...roost, head: joint(0, -.064, -.125, -.24, -1.08, -.23) }), key(72, roost),
  ] }),
  defineClip({ id: 'wake', label: 'Wake', frames: 40, keys: [
    key(0, roost), key(11, { ...roost, head: joint(0, -.044, -.096, -.34, -.78, -.18), ...lids(.06) }),
    key(24, { ...alert, ...wings(.33, .78) }), key(40, perch),
  ], cues: [cue(19, 'eyes-open'), cue(24, 'stretch')] }),
  defineClip({ id: 'feed', label: 'Peck to feed', frames: 42, playback: 'loop', keys: [
    key(0, nibble), key(8, { ...nibble, head: joint(0, -.032, -.022, .29) }), key(12, peck),
    key(20, nibble), key(29, { ...peck, head: joint(0, -.051, .093, .89, -.18) }), key(35, peck), key(42, nibble),
  ], cues: [cue(12, 'beak-contact'), cue(29, 'beak-contact')] }),
  defineClip({ id: 'startle', label: 'Startled perch launch', frames: 24, keys: [
    key(0, perch), key(4, recoil), key(9, { ...alert, ...wings(.74, .22), ...talons(.09) }),
    key(15, flight(.54, -.33, -.24, .14)), key(24, flapCenter),
  ], cues: [cue(11, 'talon-release')], travel: [[0, [0, 0, 0]], [24, [0, .72, .88]]] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 19, keys: [
    key(0, perch), key(4, recoil), key(11, { ...recoil, ...lids(.055), ...wings(.13, 1.02, -.04) }),
    key(19, { ...alert, ...wings(.16, .88) }),
  ], cues: [cue(4, 'recoil')] }),
  defineClip({ id: 'recover', label: 'Recover', frames: 25, keys: [
    key(0, { ...alert, ...wings(.16, .88) }), key(8, { ...alert, ...forks(-.03, -.16, -.12) }), key(25, perch),
  ] }),
  defineClip({ id: 'signal', label: 'Ridge call', frames: 39, keys: [
    key(0, perch), key(8, alert), key(13, { ...alert, head: joint(0, .043, .04, -.22), jaw: joint(0, 0, 0, .48), ...wings(.21, .89) }),
    key(20, alert), key(26, { ...alert, jaw: joint(0, 0, 0, .45), ...wings(.17, .96) }), key(39, perch),
  ], cues: [cue(13, 'call'), cue(26, 'call')] }),
  defineClip({ id: 'perch', label: 'Perch', frames: 36, playback: 'hold', keys: [key(0, perch), key(36, perch)] }),
  defineClip({ id: 'talon-launch', label: 'Talon launch', frames: 30, keys: [
    key(0, perch), key(6, { ...perch, body: joint(0, -.158, -.02, .09), ...wings(.18, .76), ...planted(.08) }),
    key(11, { ...flight(.12, .84, -.16, 0, .12), ...talons(.1) }),
    key(16, flight(.44, -.43, -.24)), key(24, flapUp), key(30, flapCenter),
  ], cues: [cue(11, 'talon-release'), cue(16, 'downstroke')], travel: [
    [0, [0, 0, 0]], [11, [0, .09, .11]], [30, [0, .96, .94]],
  ] }),
  defineClip({ id: 'flap', label: 'Power flap', frames: 24, playback: 'loop', keys: [
    key(0, flapCenter), key(6, flapUp), key(11, flapCenter), key(17, flapDown), key(24, flapCenter),
  ], cues: [cue(17, 'downstroke')], travel: [[0, [0, 0, 0]], [24, [0, .34, 1.61]]] }),
  defineClip({ id: 'glide', label: 'Glide', frames: 48, playback: 'loop', keys: [
    key(0, glide), key(12, flight(.94, .13, -.142, -.063)), key(24, glideUp),
    key(36, flight(.94, .092, -.146, .063)), key(48, glide),
  ], travel: [[0, [0, 0, 0]], [48, [0, -.16, 3.2]]] }),
  thermal(-1), thermal(1),
  defineClip({ id: 'dive', label: 'Head-first dive', frames: 28, keys: [
    key(0, glideUp), key(6, flight(1.14, .24, .27, .10, .19)), key(13, dive),
    key(21, flight(.55, .13, .80, -.05, .47)), key(28, flight(.34, .11, .61, 0, .45)),
  ], cues: [cue(13, 'dive-commit')], travel: [[0, [0, 0, 0]], [14, [0, -.33, .80]], [28, [0, -1.2, 2.73]]] }),
  defineClip({ id: 'airbrake', label: 'Airbrake', frames: 24, keys: [
    key(0, flight(.34, .11, .61, 0, .45)), key(7, brake), key(15, {
      ...flight(.53, .26, -.42, 0, -.12), ...forks(.35, 0, -.14), ...talons(.20),
    }), key(24, { ...flight(.35, .11, -.25), ...talons(.13) }),
  ], cues: [cue(7, 'tail-fan')], travel: [[0, [0, 0, 0]], [24, [0, -.38, .68]]] }),
  defineClip({ id: 'talon-landing', label: 'Talon landing', frames: 28, keys: [
    key(0, { ...flight(.35, .11, -.25), ...talons(.13) }), key(7, { ...brake, body: joint(0, .26, .04, -.28), ...talons(.08) }),
    key(15, { ...perch, ...wings(.49, .26), ...forks(.34, 0, -.16) }),
    key(21, { ...perch, ...wings(.07, 1.07) }), key(28, perch),
  ], cues: [cue(15, 'talon-contact'), cue(21, 'wings-folded')], travel: [[0, [0, 0, 0]], [28, [0, -.39, .40]]] }),
  defineClip({ id: 'aerial-roll', label: 'Aerial roll', frames: 39, keys: [
    key(0, glide), key(7, flight(1.26, .24, -.08, .51, .56)), key(16, {
      ...flight(1.39, .08, -.08, 0, .92), body: joint(0, 1.39, .06, -.06, .03, 2.63), ...forks(.16, -.25),
    }), key(24, {
      ...flight(1.41, -.04, -.18, 0, .92), body: joint(0, 1.41, .066, -.16, .09, 4.47), ...forks(.17, .25),
    }), key(28, { ...flight(1.25, .17, -.17, 0, .75), body: joint(0, 1.25, .045, -.17, .04, 5.35) }),
    key(32, { ...glideUp, body: joint(0, .97, 0, -.165, 0, 5.95) }),
    key(39, { ...glide, body: joint(0, .91, 0, -.13, 0, 2 * Math.PI) }),
  ], cues: [cue(18, 'inverted')], travel: [[0, [0, 0, 0]], [39, [.51, .03, 1.68]]] }),
  defineClip({ id: 'preen', label: 'Preen wing feathers', frames: 47, keys: [
    key(0, perch), key(11, preen), key(18, { ...preen, head: joint(-.156, -.065, -.16, .62, -1.30, -.19), jaw: joint(0, 0, 0, -.055) }),
    key(24, preen), key(32, { ...preen, head: joint(-.16, -.064, -.18, .59, -1.46, -.23) }), key(47, perch),
  ], cues: [cue(18, 'feather-contact'), cue(32, 'feather-contact')] }),
  defineClip({ id: 'warning-swoop', label: 'Warning swoop', frames: 37, keys: [
    key(0, glide), key(7, flight(1.15, .44, .18, -.11, .07)), key(15, flight(.58, .064, .57, -.17, .17)),
    key(22, { ...flight(.42, .38, -.29, -.083), ...talons(.18), jaw: joint(0, 0, 0, .32) }),
    key(30, flight(.72, -.32, -.31, .07)), key(37, glide),
  ], cues: [cue(22, 'warning-pass')], travel: [
    [0, [0, 0, 0]], [13, [0, -.21, .83]], [22, [.02, -.77, 1.86]], [37, [.04, -.15, 3.2]],
  ] }),
];
