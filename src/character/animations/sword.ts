import { cue, defineClip, joint, key, type Pose } from './model';

export const swordReady: Pose = {
  body: joint(.04, -.08, 0, .09, -.12, -.05),
  leftHand: joint(-.09, .09, .15, -.16, .1, .1),
  rightHand: joint(.18, .19, .28, .37, 0, -.38),
  leftFoot: joint(-.16, 0, .26, 0, -.15), rightFoot: joint(.18, 0, -.26, 0, .28),
  leftCoat: joint(0, 0, 0, .13, .02, -.07), rightCoat: joint(0, 0, 0, .16, .04, .05),
  face: 'focused', sword: 'hand',
};

const stowed: Pose = { sword: 'back', face: 'focused' };
const reachHilt: Pose = {
  ...stowed,
  body: joint(-.04, -.02, .04, .06, -.24, .06),
  leftHand: joint(-.18, .13, .15, 0, .1, .3), rightHand: joint(-.424, .537, -1.069, .06, -.24, -.53),
  leftFoot: swordReady.leftFoot, rightFoot: swordReady.rightFoot,
};
const reachAround: Pose = {
  ...reachHilt, rightHand: joint(.28, .33, -.86, .04, -.28, -.61),
};
const drawn: Pose = {
  ...swordReady,
  body: joint(.03, .07, -.03, -.15, .13, -.12), rightHand: joint(.54, 1.02, -.3, -.22, .14, -.57),
  leftHand: joint(-.25, .02, .39, 0, .16, .15),
  rightCoat: joint(0, 0, 0, -.27, -.22, .15),
};
const windRight: Pose = {
  ...swordReady,
  body: joint(.14, -.12, -.06, .1, -.45, -.12),
  rightHand: joint(.49, .46, -.65, -.25, .08, -1.09), leftHand: joint(-.19, .22, .53),
  leftCoat: joint(0, 0, 0, .09, -.32, -.23), rightCoat: joint(0, 0, 0, .26, -.19, .21),
};
const cutAcross: Pose = {
  ...swordReady,
  body: joint(-.06, -.14, .12, .19, .23, .11),
  rightHand: joint(-.7, .52, 1.05, 1.12, .18, .52), leftHand: joint(-.28, .22, -.48, -.11, .08, .2),
  face: 'effort', rightCoat: joint(0, 0, 0, .49, -.21, .34),
};
const followLeft: Pose = {
  ...swordReady,
  body: joint(-.14, -.18, .08, .18, .25, .14),
  rightHand: joint(-1.8, .42, 1.01, .61, -.1, 1.17), leftHand: joint(-.44, .26, -.52, -.13, .1, .25),
  leftCoat: joint(0, 0, 0, .18, .22, -.27), rightCoat: joint(0, 0, 0, .34, .28, .36),
};
const reverseCut: Pose = {
  ...swordReady,
  body: joint(.16, -.11, .04, .14, -.22, -.14),
  rightHand: joint(.41, .5, .86, .62, -.12, -1.24), leftHand: joint(-.34, .09, .25, -.13, 0, .21),
  leftCoat: joint(0, 0, 0, .39, .19, -.32), face: 'effort',
};
const highBlade: Pose = {
  ...swordReady,
  body: joint(.03, .07, -.04, -.15, -.26, -.06),
  rightHand: joint(-.06, 1.77, .67, -.55, -.14, -.17), leftHand: joint(-.45, .19, .18, .11, .14, .24),
  leftFoot: joint(-.17, 0, .45, 0, -.13), rightFoot: joint(.25, 0, -.34, 0, .27),
  leftCoat: joint(0, 0, 0, -.17, -.21, -.14), rightCoat: joint(0, 0, 0, -.34, -.14, .18),
};
const chopped: Pose = {
  ...highBlade,
  body: joint(.07, -.21, .19, .26, -.07, -.03),
  rightHand: joint(-.14, .07, 1.02, 1.75, 0, -.11), leftHand: joint(-.28, .26, -.41, -.15, 0, .33),
  leftCoat: joint(0, 0, 0, .48, -.05, -.18), rightCoat: joint(0, 0, 0, .63, -.02, .27), face: 'effort',
};
const thrustCoil: Pose = {
  ...swordReady,
  body: joint(.17, -.15, -.15, -.09, -.26, -.09),
  rightHand: joint(.17, .13, -.71, 1.54, .04, -.11), leftHand: joint(-.24, .36, .44, .12, .19, .18),
};
const thrustOut: Pose = {
  ...swordReady,
  body: joint(.07, -.13, .25, .24, .03, .03),
  rightHand: joint(-.33, .25, 1.34, 1.59, 0, -.08), leftHand: joint(-.43, -.06, -.56, -.3, 0, .32),
  leftFoot: joint(-.11, 0, .63, 0, -.12), rightFoot: joint(.19, .14, -.6, -.32, .14),
  leftCoat: joint(0, 0, 0, .55, 0, -.2), rightCoat: joint(0, 0, 0, .65, 0, .24), face: 'effort',
};
export const riposteStart: Pose = {
  ...swordReady, shield: 'hand', body: joint(-.09, -.14, -.07, .09, .16, .12),
  leftHand: joint(.38, .51, .93, -.03, -.17, .2), rightHand: joint(.44, .58, .44, .88, .15, -.68),
};
const spinCoil: Pose = {
  ...windRight, body: joint(.06, -.21, -.07, .22, -.3, -.12), rightHand: joint(.45, .26, -.35, .14, 0, -1.04),
  leftFoot: joint(-.15, 0, .23, 0, -.28), rightFoot: joint(.27, 0, -.35, 0, .11), turn: -.23,
};
const spinOpen: Pose = {
  ...swordReady,
  body: joint(0, -.09, 0, .12, 0, -.11), rightHand: joint(.56, .43, .16, 0, -.04, -1.32),
  leftHand: joint(-.5, .5, -.28, .08, .08, .27),
  leftFoot: joint(-.12, .19, -.19, -.3, -.31), rightFoot: joint(.13, .06, .1, .12, .38),
  leftCoat: joint(0, 0, 0, .44, -.29, -.37), rightCoat: joint(0, 0, 0, .47, .21, .38), face: 'effort',
};
const runningWind: Pose = {
  ...windRight,
  body: joint(.05, -.03, .08, .28, -.28, -.09),
  rightHand: joint(.3, .38, -.75, -.36, .12, -.67), leftHand: joint(-.05, .31, .55),
  leftFoot: joint(-.12, .31, .5, .24, -.15), rightFoot: joint(.2, 0, -.53, -.63, .08),
  leftCoat: joint(0, 0, 0, .46, -.11, -.28), rightCoat: joint(0, 0, 0, .5, .16, .15),
};
const runningHit: Pose = {
  ...cutAcross, body: joint(-.03, -.08, .21, .26, .18, .08),
  leftFoot: joint(-.22, 0, .56, 0, -.11), rightFoot: joint(.24, .27, -.59, -.53, .22),
};
const aerialRise: Pose = {
  ...highBlade, body: joint(0, .45, 0, -.1, -.21, -.08),
  leftFoot: joint(-.1, .67, .39, -.27, -.12), rightFoot: joint(.25, .37, -.32, -.31, .32),
  rightHand: joint(-.07, 1.99, .65, -.62, -.12, -.27), leftHand: joint(-.43, .57, .07, -.02, .1, .36),
};
const aerialHit: Pose = {
  ...cutAcross, body: joint(-.04, .25, .17, .27, .12, .14),
  rightHand: joint(-.65, .78, 1.08, 1.69, .02, .36), leftHand: joint(-.36, .6, -.17),
  leftFoot: joint(-.23, .45, .29, -.25, -.09), rightFoot: joint(.3, .36, -.27, -.16, .22),
};

export const swordClips = [
  defineClip({ id: 'sword-draw', label: 'Draw sword', frames: 24,
    keys: [key(0, stowed), key(5, reachAround), key(8, reachHilt), key(9, { ...reachHilt, sword: 'hand' }),
      key(12, { ...reachAround, sword: 'hand' }), key(16, drawn), key(24, swordReady)],
    cues: [cue(9, 'sword-grip'), cue(16, 'blade-clear')] }),
  defineClip({ id: 'sword-sheathe', label: 'Sheathe sword', frames: 24,
    keys: [key(0, swordReady), key(7, drawn), key(12, { ...reachAround, sword: 'hand' }),
      key(15, { ...reachHilt, sword: 'hand' }), key(16, reachHilt), key(19, reachAround), key(24, stowed)],
    cues: [cue(16, 'blade-stowed')] }),
  defineClip({ id: 'sword-ready', label: 'Sword ready', frames: 36, playback: 'loop',
    keys: [key(0, swordReady), key(18, { ...swordReady,
      body: joint(.04, -.047, 0, .065, -.11, -.06), rightHand: joint(.21, .22, .24, .31, 0, -.37) }), key(36, swordReady)] }),
  defineClip({ id: 'sword-slash-out', label: 'Outward slash', frames: 22,
    keys: [key(0, swordReady), key(6, windRight), key(10, cutAcross), key(13, followLeft), key(22, swordReady)],
    cues: [cue(10, 'blade-contact'), cue(13, 'combo-link')] }),
  defineClip({ id: 'sword-slash-return', label: 'Return slash', frames: 21,
    keys: [key(0, swordReady), key(6, followLeft), key(10, { ...cutAcross, rightHand: joint(-.72, .58, 1.06, 1.47, .12, .12) }),
      key(13, reverseCut), key(21, swordReady)], cues: [cue(10, 'blade-contact'), cue(13, 'combo-link')] }),
  defineClip({ id: 'sword-combo-finisher', label: 'Combo finisher', frames: 28,
    keys: [key(0, swordReady), key(6, reverseCut), key(13, highBlade),
      key(16, { ...cutAcross, rightHand: joint(-.83, .83, 1.25, 1.55, 0, .47) }), key(20, followLeft), key(28, swordReady)],
    cues: [cue(16, 'blade-contact'), cue(20, 'left-foot-plant')] }),
  defineClip({ id: 'sword-thrust', label: 'Thrust', frames: 23,
    keys: [key(0, swordReady), key(8, thrustCoil), key(11, thrustOut), key(14, thrustOut), key(23, swordReady)],
    cues: [cue(11, 'blade-contact'), cue(11, 'left-foot-plant')], travel: [[0, [0, 0, 0]], [14, [0, 0, .35]], [23, [0, 0, .35]]] }),
  defineClip({ id: 'sword-heavy-overhead', label: 'Heavy overhead cut', frames: 36,
    keys: [key(0, swordReady), key(10, highBlade), key(17, highBlade), key(21, chopped), key(26, chopped), key(36, swordReady)],
    cues: [cue(17, 'windup-complete'), cue(21, 'blade-contact')] }),
  defineClip({ id: 'sword-spin', label: 'Spin cut', frames: 32,
    keys: [key(0, swordReady), key(8, spinCoil), key(11, { ...spinOpen, turn: .35 }),
      key(14, { ...spinOpen, turn: 1.65 }), key(18, { ...spinOpen, turn: 3.6 }),
      key(22, { ...spinOpen, turn: 5.4 }), key(26, { ...reverseCut, turn: Math.PI * 2 }),
      key(32, { ...swordReady, turn: Math.PI * 2 })], cues: [cue(11, 'blade-active-start'), cue(22, 'blade-active-end')] }),
  defineClip({ id: 'sword-running-cut', label: 'Running cut', frames: 25,
    keys: [key(0, runningWind), key(4, { ...runningWind, body: joint(.04, .08, .11, .32, -.26),
      rightFoot: joint(.13, .25, -.56, -.55, .19) }), key(8, runningHit), key(12, followLeft), key(25, swordReady)],
    cues: [cue(8, 'left-foot-plant'), cue(8, 'blade-contact')], travel: [[0, [0, 0, 0]], [12, [0, 0, .95]], [25, [0, 0, 1.23]]] }),
  defineClip({ id: 'sword-aerial-cut', label: 'Aerial cut', frames: 30,
    keys: [key(0, swordReady), key(9, aerialRise), key(12, aerialRise), key(16, aerialHit), key(21, chopped), key(30, swordReady)],
    cues: [cue(6, 'takeoff'), cue(16, 'blade-contact'), cue(21, 'land')] }),
  defineClip({ id: 'sword-riposte', label: 'Riposte', frames: 21,
    keys: [key(0, riposteStart), key(4, { ...thrustCoil, shield: 'hand' }), key(8, { ...thrustOut, shield: 'hand' }),
      key(12, { ...reverseCut, shield: 'hand' }), key(21, riposteStart)],
    cues: [cue(8, 'blade-contact'), cue(8, 'left-foot-plant')], travel: [[0, [0, 0, 0]], [10, [0, 0, .27]], [21, [0, 0, .27]]] }),
];
