import { cue, defineClip, joint, key, type Pose } from '../model';

function wings(lift: number, sweep = 0, left = 0, right = 0): Pose {
  return {
    leftWing: joint(0, 0, 0, 0, -sweep, -lift - left),
    rightWing: joint(0, 0, 0, 0, sweep, lift + right),
    leftTip: joint(0, 0, 0, 0, -.31 * sweep, -.39 * (lift + left)),
    rightTip: joint(0, 0, 0, 0, .31 * sweep, .39 * (lift + right)),
  };
}

function feelers(nod: number, flare = 0, asymmetric = 0): Pose {
  return {
    leftAntenna: joint(0, 0, 0, nod, -.34 * flare, flare + asymmetric),
    rightAntenna: joint(0, 0, 0, nod, .34 * flare, -flare + asymmetric * .55),
  };
}

function lids(closure: number): Pose {
  return { leftLid: joint(0, -closure), rightLid: joint(0, -closure) };
}

function feet(tuck: number, step = 0): Pose {
  return {
    leftLeg: joint(0, tuck * .094, step * .08, -.98 * tuck + step * .34, 0, .13 * tuck),
    rightLeg: joint(0, tuck * .094, -step * .08, -.98 * tuck - step * .34, 0, -.13 * tuck),
  };
}

function fly(height: number, flap: number, pitch = 0, bank = 0, sweep = .10): Pose {
  return {
    body: joint(0, height, 0, pitch, 0, bank), head: joint(0, 0, 0, -pitch * .45, 0, -bank * .32),
    ...wings(flap, sweep, bank * .42, -bank * .42), ...feelers(-.24 + pitch * .42, -.17, bank * .28), ...feet(.82),
  };
}

const perched: Pose = { body: joint(0, -.074), ...wings(-.07, .14), ...feet(.03) };
const folded: Pose = { ...perched, ...wings(-.06, .83), ...feelers(.24, -.19) };
const asleep: Pose = {
  ...folded, body: joint(0, -.15, -.044, -.07), head: joint(0, -.014, 0, .31),
  ...feelers(.42, -.26), ...feet(.52), ...lids(.135),
};
const brightAlert: Pose = {
  ...perched, body: joint(0, .036, -.037, -.17), head: joint(0, .038, .013, -.18),
  ...wings(.19, .05), ...feelers(-.58, .16),
};
const nectar: Pose = {
  ...folded, body: joint(0, -.079, .064, .15), head: joint(0, -.028, .065, .43),
  ...feelers(.31, .07), ...feet(.18), proboscis: joint(0, 0, 0, -.44),
};
const hover = fly(.77, .16, -.03);
const hoverUp = fly(.803, .82, -.055);
const hoverDown = fly(.744, -.37, .008);
const forward = fly(.81, .19, .24, 0, .20);
const bank = fly(.86, .29, .13, .59, .24);
const readyToLand: Pose = { ...fly(.43, .26, -.24), ...feet(.10), ...feelers(-.33, .09) };
const startled: Pose = { ...fly(.46, .91, -.18, -.24), ...feelers(-.51, .21), ...feet(.28) };
const flinched: Pose = { ...folded, body: joint(-.07, .015, -.14, -.21, -.14, -.18), ...wings(-.09, .68, .02, .25), ...lids(.135) };
const groom: Pose = {
  ...folded, head: joint(0, .04, .01, .31, -.26, .15), ...feelers(.55, -.19, -.31), ...feet(.20, .79),
  leftLeg: joint(.018, .29, .145, -1.89, .18, .16), ...lids(.06),
};

export const lanternMothClips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 56, playback: 'loop', keys: [
    key(0, perched), key(18, { ...perched, body: joint(0, -.018), ...feelers(.13, .05, .07) }),
    key(37, { ...perched, ...wings(.018, .17), ...feelers(-.11, -.045) }), key(56, perched),
  ] }),
  defineClip({ id: 'alert', label: 'Alert', frames: 25, keys: [
    key(0, perched), key(6, brightAlert), key(13, { ...brightAlert, head: joint(0, .04, .014, -.16, .31) }), key(25, brightAlert),
  ], cues: [cue(6, 'antennae-raised')] }),
  defineClip({ id: 'turn', label: 'Perch turn', frames: 24, keys: [
    key(0, perched), key(6, { ...perched, head: joint(0, 0, 0, 0, -.42), ...feet(.10, .7) }),
    key(14, { ...perched, body: joint(0, -.025, 0, 0, -.45), ...feet(.10, -.7) }),
    key(24, { ...perched, body: joint(0, -.074, 0, 0, -.81) }),
  ], cues: [cue(13, 'perch-contact')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 37, keys: [
    key(0, perched), key(11, folded), key(27, { ...asleep, ...lids(.07) }), key(37, asleep),
  ], cues: [cue(11, 'wings-folded'), cue(37, 'eyes-shut')] }),
  defineClip({ id: 'sleep', label: 'Sleep', frames: 72, playback: 'loop', keys: [
    key(0, asleep), key(32, { ...asleep, body: joint(0, -.132, -.042, -.085), ...feelers(.43, -.22, .075) }), key(72, asleep),
  ] }),
  defineClip({ id: 'wake', label: 'Wake', frames: 40, keys: [
    key(0, asleep), key(10, { ...asleep, ...feelers(.24, -.05, .24), ...lids(.077) }),
    key(18, folded), key(28, { ...brightAlert, ...wings(.40, .13) }), key(40, perched),
  ], cues: [cue(17, 'eyes-open'), cue(27, 'stretch')] }),
  defineClip({ id: 'feed', label: 'Sip nectar', frames: 38, playback: 'loop', keys: [
    key(0, nectar), key(9, {
      ...nectar, head: joint(0, -.045, .104, .59), ...feelers(.48, .115), proboscis: joint(0, 0, 0, -1.56),
    }), key(18, nectar), key(28, {
      ...nectar, head: joint(0, -.041, .094, .54), ...feelers(.41, .10, -.12), proboscis: joint(0, 0, 0, -1.41),
    }), key(38, nectar),
  ], cues: [cue(9, 'nectar-contact'), cue(28, 'nectar-contact')] }),
  defineClip({ id: 'startle', label: 'Startle', frames: 25, keys: [
    key(0, perched), key(4, { ...folded, ...feelers(-.58, .32) }), key(10, startled),
    key(16, fly(.39, -.35, -.06, -.18)), key(25, hover),
  ], cues: [cue(6, 'perch-release')] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 16, keys: [
    key(0, perched), key(4, flinched), key(10, { ...flinched, ...feelers(.49, -.23) }), key(16, { ...perched, ...wings(-.16, .43) }),
  ], cues: [cue(4, 'recoil')] }),
  defineClip({ id: 'recover', label: 'Recover', frames: 26, keys: [
    key(0, { ...perched, ...wings(-.16, .43) }), key(8, { ...perched, ...wings(.28, .27), ...feelers(-.24, .24) }),
    key(16, { ...perched, ...wings(-.08, .52) }), key(26, perched),
  ] }),
  defineClip({ id: 'signal', label: 'Flash wing panels', frames: 32, keys: [
    key(0, folded), key(6, { ...brightAlert, ...wings(.32, .11) }), key(14, { ...perched, ...wings(.04, .51) }),
    key(22, { ...brightAlert, ...wings(.38, .10) }), key(32, folded),
  ], cues: [cue(6, 'signal'), cue(22, 'signal')] }),
  defineClip({ id: 'perch', label: 'Perch', frames: 32, playback: 'hold', keys: [key(0, perched), key(32, perched)] }),
  defineClip({ id: 'wing-fold', label: 'Fold wings', frames: 21, keys: [
    key(0, perched), key(6, { ...perched, ...wings(.26, .26) }), key(13, { ...folded, ...wings(-.12, .69) }), key(21, folded),
  ], cues: [cue(21, 'wings-folded')] }),
  defineClip({ id: 'takeoff', label: 'Wing unfurl and takeoff', frames: 23, keys: [
    key(0, folded), key(6, { ...brightAlert, ...wings(.77, .24) }), key(10, fly(.32, -.39, -.15)),
    key(16, fly(.62, .69, -.17)), key(23, hover),
  ], cues: [cue(8, 'perch-release'), cue(10, 'downstroke')], travel: [[0, [0, 0, 0]], [23, [0, .64, .15]]] }),
  defineClip({ id: 'hover', label: 'Hover', frames: 12, playback: 'loop', keys: [
    key(0, hover), key(3, hoverUp), key(6, hover), key(9, hoverDown), key(12, hover),
  ], cues: [cue(9, 'downstroke')] }),
  defineClip({ id: 'forward-flutter', label: 'Forward flutter', frames: 16, playback: 'loop', keys: [
    key(0, forward), key(4, fly(.89, .90, .24, .03, .26)), key(8, forward), key(12, fly(.76, -.31, .21, -.04, .17)), key(16, forward),
  ], cues: [cue(12, 'downstroke')], travel: [[0, [0, 0, 0]], [16, [0, 0, 1.24]]] }),
  defineClip({ id: 'escape-flutter', label: 'Escape flutter', frames: 10, playback: 'loop', keys: [
    key(0, fly(.97, .22, .34, -.12, .32)), key(2, fly(1.01, 1.08, .39, -.14, .27)),
    key(5, fly(.93, -.47, .31, -.21, .35)), key(8, fly(.95, .46, .33, -.11, .32)), key(10, fly(.97, .22, .34, -.12, .32)),
  ], cues: [cue(5, 'downstroke')], travel: [[0, [0, 0, 0]], [10, [0, .07, 1.12]]] }),
  defineClip({ id: 'bank', label: 'Bank', frames: 22, keys: [
    key(0, forward), key(5, fly(.88, .59, .22, .35, .19)), key(12, bank),
    key(16, fly(.81, -.15, .10, .37, .15)), key(22, hover),
  ], cues: [cue(12, 'bank-apex')], travel: [[0, [0, 0, 0]], [12, [.28, .13, .52]], [22, [.67, .02, .76]]] }),
  defineClip({ id: 'lantern-spiral', label: 'Lantern spiral', frames: 24, playback: 'loop', keys: [
    key(0, bank), key(4, fly(.98, .87, .12, .49, .17)), key(8, fly(.91, -.26, .22, .39, .19)),
    key(12, fly(.76, .51, .15, .55, .23)), key(16, fly(.71, -.34, .17, .48, .20)),
    key(20, fly(.78, .60, .13, .38, .21)), key(24, bank),
  ], cues: [cue(4, 'spiral-apex'), cue(18, 'lantern-pass')], travel: [
    [0, [0, 0, 0]], [6, [.25, .10, .24]], [12, [.52, .02, .42]], [18, [.27, -.12, .17]], [24, [0, 0, 0]],
  ] }),
  defineClip({ id: 'land', label: 'Land on a perch', frames: 25, keys: [
    key(0, hover), key(7, fly(.59, .68, -.19)), key(13, readyToLand), key(19, { ...perched, ...wings(.32, .22) }), key(25, perched),
  ], cues: [cue(19, 'perch-contact')], travel: [[0, [0, 0, 0]], [25, [0, -.63, .14]]] }),
  defineClip({ id: 'aerial-tumble', label: 'Aerial tumble', frames: 30, keys: [
    key(0, hover), key(5, fly(.98, .56, 0, .39)), key(13, {
      ...fly(1.09, -.06, .12, 2.72, .72), body: joint(.09, 1.09, .16, -.16, -.07, 2.72),
    }), key(19, { ...fly(1.02, .03, .03, 0, .65), body: joint(.08, 1.02, .11, .27, -.13, 4.77) }),
    key(25, { ...hoverDown, body: joint(0, .80, 0, .07, 0, 5.87) }), key(30, { ...hover, body: joint(0, .77, 0, -.03, 0, 2 * Math.PI) }),
  ], cues: [cue(15, 'inverted')], travel: [[0, [0, 0, 0]], [30, [.66, .03, .63]]] }),
  defineClip({ id: 'antenna-grooming', label: 'Antenna grooming', frames: 41, keys: [
    key(0, folded), key(9, groom), key(15, { ...groom, ...feelers(.79, -.10, -.31) }), key(22, groom),
    key(31, { ...folded, ...feelers(.08, -.11, -.16) }), key(41, folded),
  ], cues: [cue(12, 'antenna-contact'), cue(21, 'antenna-contact')] }),
];
