import { walkDistance, walkPose } from './ground';
import { cue, defineClip, joint, key, type Pose } from './model';

const carrying: Pose = {
  body: joint(0, -.03, 0, .025), leftHand: joint(.79, .22, .83, -.11, .12, -.28),
  rightHand: joint(-.79, .22, .83, -.11, -.12, .28), item: 'cube',
};

const lowering: Pose = {
  body: joint(0, -.21, .11, .25, -.03, .045), leftHand: joint(.77, -.41, 1.04, .18, .30, -.15),
  rightHand: joint(-.77, -.41, 1.04, .18, -.30, .15), leftFoot: joint(-.09, 0, .25), rightFoot: joint(.11, 0, -.2),
  leftCoat: joint(0, 0, 0, -.13, .06, -.12), rightCoat: joint(0, 0, 0, -.12, -.07, .11), face: 'focused',
};

const braced: Pose = {
  body: joint(0, -.12, .07, .23, 0, .055), leftHand: joint(.23, .22, .94, .32, .04, -.33),
  rightHand: joint(-.2, .23, .94, .32, -.04, .33), leftFoot: joint(-.16, 0, .23), rightFoot: joint(.14, 0, -.27), face: 'effort',
};

function carryWalk(phase: number): Pose {
  const walk = walkPose(phase);
  const lift = .024 * (1 - Math.cos(phase * Math.PI * 4));
  return {
    ...walk,
    body: joint(0, lift - .04, 0, .04, 0, Math.cos(phase * Math.PI * 2) * .065),
    leftHand: joint(.79, .22 + lift, .83, -.11, .12, -.28),
    rightHand: joint(-.79, .22 + lift, .83, -.11, -.12, .28), item: 'cube',
  };
}

const snack: Pose = {
  body: joint(.01, -.03, 0, .035, .10, -.045), rightHand: joint(-.27, .16, .27, .12, -.1, .30),
  leftHand: joint(-.11, .13, .18, -.12, .14, -.22), item: 'bread',
};

const bite: Pose = {
  body: joint(0, -.02, .015, .115, -.018, .045), rightHand: joint(-1.10, .56, .49, .16, -.09, .43),
  leftHand: joint(-.18, .18, .16, -.12, .14, -.35), item: 'bread', face: 'effort',
};

const punched: Pose = {
  body: joint(.065, -.09, .13, .27, -.27, -.11), leftHand: joint(-.39, .07, -.24, -.2, -.21, -.32),
  rightHand: joint(-.67, .43, 1.89, .48, -.2, .19), leftFoot: joint(-.21, 0, .4), rightFoot: joint(.39, .04, -.38, .35),
  leftCoat: joint(0, 0, 0, -.46, .18, -.19), rightCoat: joint(0, 0, 0, -.32, -.04, .16), face: 'effort',
};

export const interactionClips = [
  defineClip({
    id: 'pickup', label: 'Reach and pick up', frames: 24,
    keys: [key(0, {}),
      key(5, { body: joint(.04, -.07, .04, .13, -.1), leftHand: joint(.21, -.15, .52), rightHand: joint(-.32, -.04, .69), leftFoot: joint(-.07, 0, .15), face: 'focused' }),
      key(10, lowering), key(11, { ...lowering, item: 'cube' }),
      key(17, { ...carrying, body: joint(.012, -.10, .035, .11), leftFoot: joint(-.075, 0, .17), rightFoot: joint(.06, .06, -.055) }), key(24, carrying)],
    cues: [cue(11, 'two-hand-grip'), cue(13, 'lift-start')],
  }),
  defineClip({
    id: 'carry', label: 'Carry hold', frames: 48, playback: 'loop',
    keys: [key(0, carrying), key(15, { ...carrying, body: joint(0, .015, 0, .025), leftHand: joint(.79, .25, .83), rightHand: joint(-.79, .25, .83) }),
      key(31, { ...carrying, body: joint(0, -.065, 0, .015, .035), leftHand: joint(.79, .20, .82), rightHand: joint(-.79, .20, .82) }), key(48, carrying)],
  }),
  defineClip({
    id: 'carry-walk', label: 'Carry walk', frames: 24, playback: 'loop',
    keys: Array.from({ length: 25 }, (_, frame) => key(frame, carryWalk(frame / 24))),
    cues: [cue(0, 'left-foot-plant'), cue(12, 'right-foot-plant')],
    travel: [[0, [0, 0, 0]], [24, [0, 0, walkDistance]]],
  }),
  defineClip({
    id: 'place', label: 'Place object', frames: 24,
    keys: [key(0, carrying), key(7, { ...carrying, body: joint(0, -.11, .06, .118), leftFoot: joint(-.07, 0, .21), rightFoot: joint(.06, 0, -.13) }),
      key(11, { ...lowering, item: 'cube' }), key(12, lowering),
      key(16, { ...lowering, leftHand: joint(.55, -.31, .83, .17), rightHand: joint(-.55, -.31, .83, .17), face: 'neutral' }), key(24, {})],
    cues: [cue(11, 'placement-contact'), cue(12, 'hands-release')],
  }),
  defineClip({
    id: 'push', label: 'Push', frames: 25,
    keys: [key(0, {}), key(6, { ...braced, body: joint(0, -.08, -.07, .12, 0, .06) }),
      key(12, { ...braced, body: joint(0, -.22, .18, .37, 0, .12), leftHand: joint(.21, .17, 1.18, .33), rightHand: joint(-.21, .17, 1.18, .33), leftFoot: joint(-.12, 0, .23), rightFoot: joint(.15, 0, -.46, .28) }),
      key(18, { ...braced, body: joint(-.05, -.16, .15, .23, .1, -.068), leftHand: joint(.20, .19, 1.26, .24), rightHand: joint(-.20, .19, 1.26, .24), leftFoot: joint(-.09, 0, .24), rightFoot: joint(.12, .18, -.08) }), key(25, braced)],
    cues: [cue(6, 'hands-contact'), cue(12, 'push-force'), cue(25, 'right-foot-plant')],
    travel: [[0, [0, 0, 0]], [9, [0, 0, 0]], [25, [0, 0, .48]]],
  }),
  defineClip({
    id: 'pull', label: 'Pull', frames: 25,
    keys: [key(0, {}), key(7, { ...braced, body: joint(0, -.07, .15, .21), leftHand: joint(.28, .11, 1.14), rightHand: joint(-.26, .11, 1.14) }),
      key(11, { ...braced, body: joint(.035, -.18, -.16, -.4, -.04, -.15), leftHand: joint(.28, .14, .94, -.17), rightHand: joint(-.26, .14, .94, -.17), leftFoot: joint(-.24, 0, .24), rightFoot: joint(.21, 0, -.46) }),
      key(17, { ...braced, body: joint(.036, -.16, -.18, -.33, -.1, -.11), leftHand: joint(.25, .07, .7, -.14), rightHand: joint(-.24, .07, .7, -.14), leftFoot: joint(-.18, .22, -.24), rightFoot: joint(.27, 0, -.5) }),
      key(25, { ...braced, body: joint(0, -.06, -.07, -.15), leftHand: joint(.23, .15, .73), rightHand: joint(-.21, .15, .73) })],
    cues: [cue(7, 'two-hand-grip'), cue(11, 'pull-force'), cue(11, 'right-foot-plant'), cue(23, 'left-foot-plant')],
    travel: [[0, [0, 0, 0]], [9, [0, 0, 0]], [25, [0, 0, -.45]]],
  }),
  defineClip({
    id: 'use', label: 'Open or use', frames: 23,
    keys: [key(0, {}),
      key(7, { body: joint(.06, -.07, .07, .14, .1, -.1), leftHand: joint(-.11, .03, .03), rightHand: joint(-.39, .23, .79, .22, .53, .20), face: 'focused' }),
      key(10, { body: joint(.05, -.08, .088, .16, .1, -.1), rightHand: joint(-.39, .23, .85, .22, .24, .89), leftFoot: joint(-.09, 0, .15), face: 'effort' }),
      key(16, { body: joint(-.04, -.05, .05, .045, .12, .08), rightHand: joint(-.06, .12, .75, -.18, .18, .52), leftHand: joint(-.16, .2, .34), face: 'happy' }), key(23, {})],
    cues: [cue(7, 'right-hand-contact'), cue(10, 'use-activate'), cue(16, 'right-hand-release')],
  }),
  defineClip({
    id: 'eat', label: 'Eat', frames: 72,
    keys: [key(0, snack),
      key(9, { ...snack, body: joint(0, -.035, .02, .075, .085, -.02), rightHand: joint(-.55, .38, .48, .09, -.07, .32), face: 'happy' }),
      key(17, { ...bite, body: joint(0, .015, -.016, -.068, -.03, .025), rightHand: joint(-.9, .49, .69, -.09, -.09, .39), face: 'neutral' }),
      key(23, bite), key(25, { ...bite, item: 'bitten-bread', face: 'blink' }),
      key(29, { ...snack, item: 'bitten-bread', face: 'happy' }),
      key(36, { ...snack, body: joint(0, .05, -.005, -.04, .085, .02), item: 'bitten-bread', face: 'blink' }),
      key(41, { ...snack, item: 'bitten-bread', face: 'effort' }), key(47, { ...snack, item: 'bitten-bread', face: 'happy' }),
      key(57, { ...snack, body: joint(0, .10, 0, -.14, .08, .1), leftHand: joint(-.25, .2, .1), item: 'bitten-bread', face: 'happy' }),
      key(72, { ...snack, item: 'bitten-bread' })],
    cues: [cue(23, 'bread-mouth-contact'), cue(25, 'bite-taken')],
  }),
  defineClip({
    id: 'drink', label: 'Drink', frames: 38,
    keys: [key(0, { ...snack, item: 'bottle' }),
      key(9, { ...snack, body: joint(0, .025, -.02, -.105, .04, -.02), rightHand: joint(-.58, .49, .65, -.27, .06, .72), item: 'bottle', face: 'focused' }),
      key(15, { ...bite, body: joint(0, .04, -.03, -.22, .03, .03), rightHand: joint(-1.04, .7, .64, -1.12, -.1, .20), item: 'bottle', face: 'blink' }),
      key(23, { ...bite, body: joint(.02, .075, -.04, -.27, .03, .09), rightHand: joint(-1.05, .75, .68, -1.23, -.1, .22), item: 'bottle', face: 'blink' }),
      key(30, { ...snack, body: joint(0, .075, -.055, -.09, .03, .05), rightHand: joint(-.57, .34, .5, -.36), item: 'bottle', face: 'happy' }),
      key(38, { ...snack, item: 'bottle', face: 'happy' })],
    cues: [cue(15, 'bottle-mouth-contact'), cue(22, 'sip')],
  }),
  defineClip({
    id: 'wave', label: 'Wave', frames: 39,
    keys: [key(0, {}), key(9, waving(.1)), key(14, waving(-.57)), key(20, waving(.59)), key(26, waving(-.49)), key(32, waving(.36)), key(39, {})],
    cues: [cue(9, 'wave-raised')],
  }),
  defineClip({
    id: 'cheer', label: 'Cheer', frames: 32,
    keys: [key(0, {}),
      key(6, { body: joint(0, -.22, -.03, .18), leftHand: joint(.12, -.14, -.16), rightHand: joint(-.11, -.15, -.14), leftFoot: joint(-.12), rightFoot: joint(.12), face: 'focused' }),
      key(13, { body: joint(0, .39, 0, -.09, .08, .11), leftHand: joint(-.33, 1.33, .24, -.16, .05, -.39), rightHand: joint(.38, 1.45, .18, -.22, -.03, .43), leftFoot: joint(-.12, .29, .22, -.51), rightFoot: joint(.17, .44, -.16, .31), face: 'happy' }),
      key(19, { body: joint(0, .14, 0, .015, -.06, -.08), leftHand: joint(-.25, .91, .25), rightHand: joint(.26, .96, .18), leftFoot: joint(-.104, .17, .17), rightFoot: joint(.09, .12, -.07), face: 'happy' }),
      key(23, { body: joint(0, -.13, .02, .14), leftHand: joint(-.18, .22, .34), rightHand: joint(.2, .24, .27), leftFoot: joint(-.09, 0, .12), rightFoot: joint(.09, 0, -.04), face: 'happy' }), key(32, {})],
    cues: [cue(10, 'takeoff'), cue(13, 'cheer-peak'), cue(23, 'feet-plant')],
  }),
  defineClip({
    id: 'punch', label: 'Punch', frames: 32,
    keys: [key(0, { body: joint(0, -.065, 0, .07, -.15), leftHand: joint(-.10, .19, .36), rightHand: joint(.02, .32, .30), leftFoot: joint(-.12, 0, .23), rightFoot: joint(.13, 0, -.23), face: 'focused' }),
      key(7, { ...punched, body: joint(-.095, -.16, -.07, -.12, .31, .1), rightHand: joint(.24, .46, -1.02, -.27, .41, .53), leftHand: joint(-.09, .28, .54), face: 'focused' }),
      key(11, { ...punched, body: joint(-.145, -.22, -.09, .12, .41, .11), rightHand: joint(.31, .28, -1.16, -.13, .51, .62), leftHand: joint(-.09, .24, .62), face: 'focused' }),
      key(13, { ...punched, body: joint(0, -.13, .06, .18, .04, -.1), rightHand: joint(-.27, .34, .77, .16, -.11, .33) }),
      key(15, punched), key(17, { ...punched, body: joint(.07, -.04, .17, .32, -.36, -.12), rightHand: joint(-.6, .48, 1.98, .48, -.2, .19) }),
      key(23, { ...punched, body: joint(.05, .01, -.03, -.16, .07, .14), leftHand: joint(-.21, .17, .17), rightHand: joint(-.11, .62, .51, -.21, .19, .20), face: 'focused' }),
      key(32, { body: joint(0, .035, 0, -.1, -.06, -.06), leftHand: joint(-.08, .11), rightHand: joint(.09, .76, .27, -.18, 0, .24), leftFoot: joint(-.1, 0, .16), rightFoot: joint(.11, 0, -.12), face: 'happy' })],
    cues: [cue(11, 'windup-peak'), cue(15, 'punch-contact'), cue(17, 'follow-through')],
  }),
];

function waving(tilt: number): Pose {
  return {
    body: joint(-.035, .025, 0, -.03, -.055, .065), leftHand: joint(-.045, -.055, .025),
    rightHand: joint(.22 + tilt * .31, 1.04 + Math.abs(tilt) * .1, .48 + tilt * .057, -.25, .11, tilt),
    leftFoot: joint(-.1, 0, .15), rightFoot: joint(.08, 0, -.13), face: 'happy',
  };
}
