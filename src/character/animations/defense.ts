import { cue, defineClip, joint, key, type Pose } from './model';
import { riposteStart, swordReady } from './sword';

const shieldLow: Pose = {
  ...swordReady, shield: 'hand', leftHand: joint(-.13, -.1, .15, .12, -.32, .27),
};
const guard: Pose = {
  ...shieldLow,
  body: joint(-.11, -.14, -.08, .13, .13, .07),
  leftHand: joint(.28, .98, .88, -.07, -.17, .13), rightHand: joint(.33, .21, .17, .38, .1, -.46),
  leftFoot: joint(-.22, 0, .4, 0, -.19), rightFoot: joint(.2, 0, -.34, 0, .2),
  leftCoat: joint(0, 0, 0, .12, .16, -.15), rightCoat: joint(0, 0, 0, .21, .07, .08),
};
const liftShield: Pose = {
  ...shieldLow,
  body: joint(-.04, -.04, -.03, .03, .15, .08),
  leftHand: joint(-.12, .54, .72, -.21, -.39, .28), rightHand: joint(.33, .21, .08, .33, .09, -.41),
  leftFoot: joint(-.22, .15, .3, .26, -.19),
};
const recoil: Pose = {
  ...guard,
  body: joint(.04, -.15, -.22, -.14, .24, -.16),
  leftHand: joint(.38, .80, .73, -.25, -.08, .32), rightHand: joint(.58, .25, -.24, -.21, .2, -.61),
  rightFoot: joint(.25, 0, -.56, -.25, .3), leftFoot: joint(-.17, .13, .41, .3, -.22),
  leftCoat: joint(0, 0, 0, -.3, .2, -.39), rightCoat: joint(0, 0, 0, -.48, .19, .32), face: 'effort',
};
const parryWind: Pose = {
  ...guard,
  body: joint(-.04, -.16, -.1, .12, -.21, -.04),
  rightHand: joint(.4, .64, -.33, -.27, -.11, -.62), leftHand: joint(.13, .77, .89, -.1, -.38, .28),
};
const parryCut: Pose = {
  ...riposteStart,
  body: joint(-.02, -.06, .03, .19, .11, .03),
  rightHand: joint(-.45, .78, .99, 1.02, -.02, .63), leftHand: joint(.22, .18, 1.0, -.06, -.36, .24),
  leftFoot: guard.leftFoot, rightFoot: guard.rightFoot, face: 'effort',
};
const bashWind: Pose = {
  ...guard,
  body: joint(-.14, -.17, -.1, .14, .24, .11),
  leftHand: joint(-.15, .34, .51, .12, -.41, .25), rightHand: joint(.34, .24, -.31, -.15, .1, -.52),
  leftFoot: joint(-.22, .17, .34, .09, -.29), rightFoot: joint(.23, 0, -.47, -.15, .31),
};
const bashHit: Pose = {
  ...guard,
  body: joint(-.17, -.16, .23, .28, -.06, .14),
  leftHand: joint(.43, .36, 1.43, .14, .03, .24), rightHand: joint(.4, .31, -.43, -.22, .13, -.6),
  leftFoot: joint(-.22, 0, .63, 0, -.14), rightFoot: joint(.24, .17, -.41, -.37, .27),
  leftCoat: joint(0, 0, 0, .54, -.13, -.2), rightCoat: joint(0, 0, 0, .57, .08, .25), face: 'effort',
};

function guardStrafe(side: -1 | 1) {
  const left = side < 0;
  const lead = left ? 'leftFoot' : 'rightFoot';
  const trail = left ? 'rightFoot' : 'leftFoot';
  const footYaws = { leftFoot: -.19, rightFoot: .2 };
  const footX = { leftFoot: -.22, rightFoot: .2 };
  const footZ = { leftFoot: .4, rightFoot: -.34 };
  return defineClip({ id: `guard-strafe-${left ? 'left' : 'right'}`, label: `Guard strafe ${left ? 'left' : 'right'}`,
    frames: 24, playback: 'loop', keys: [
      key(0, guard),
      key(5, { ...guard, body: joint(-.11 + side * .13, -.05, -.08, .15, .13, -side * .13),
        [lead]: joint(footX[lead] + side * .24, .19, footZ[lead], -.09, footYaws[lead]) }),
      key(9, { ...guard, body: joint(-.11 + side * .21, -.19, -.08, .15, .13, -side * .085),
        [lead]: joint(footX[lead] + side * .32, 0, footZ[lead], .02, footYaws[lead]),
        leftHand: joint(.27 + side * .04, .91, .97, -.05, -.17, .13) }),
      key(15, { ...guard, body: joint(-.11 + side * .1, -.07, -.08, .12, .13, -side * .035),
        [lead]: joint(footX[lead] + side * .15, 0, footZ[lead], 0, footYaws[lead]),
        [trail]: joint(footX[trail] + side * .16, .18, footZ[trail], -.12, footYaws[trail]) }),
      key(21, { ...guard, body: joint(-.11 + side * .02, -.16, -.08, .13, .13, .06),
        [trail]: joint(footX[trail] + side * .09, 0, footZ[trail], .02, footYaws[trail]) }), key(24, guard),
    ], cues: [cue(9, left ? 'left-foot-plant' : 'right-foot-plant'), cue(21, left ? 'right-foot-plant' : 'left-foot-plant')],
    travel: [[0, [0, 0, 0]], [24, [side * .82, 0, 0]]] });
}

function sideDodge(side: -1 | 1) {
  const left = side < 0;
  const lead = left ? 'leftFoot' : 'rightFoot';
  const trail = left ? 'rightFoot' : 'leftFoot';
  const tuck: Pose = {
    ...shieldLow,
    body: joint(-side*.16, -.26, -.12, .28, side*.15, side*.19),
    leftHand: joint(.11, .24, .59, .03, -.31, .17), rightHand: joint(.24, .08, -.4, -.24, .09, -.71),
    leftFoot: guard.leftFoot, rightFoot: guard.rightFoot,
  };
  const clear: Pose = {
    ...tuck,
    body: joint(side*.28, -.11, -.04, .24, -side*.16, -side*.24),
    [lead]: joint(side*.47, .28, .26, .38, side*.22), [trail]: joint(-side*.19, .21, -.37, -.38, -side*.13),
    leftHand: joint(.1+side*.28, .26, .73, -.08, -.26, .26), rightHand: joint(.37+side*.2, .23, -.35, -.33, .12, -.64),
    leftCoat: joint(0, 0, 0, .34, side*.31, -.29), rightCoat: joint(0, 0, 0, .34, side*.31, .29), face: 'effort',
  };
  return defineClip({ id: `dodge-${left ? 'left' : 'right'}`, label: `Dodge ${left ? 'left' : 'right'}`, frames: 18,
    keys: [key(0, shieldLow), key(4, tuck), key(7, clear), key(10, { ...clear,
      body: joint(side*.39, -.24, -.03, .3, -side*.12, -side*.28), [lead]: joint(side*.55, 0, .25, 0, side*.22) }), key(18, shieldLow)],
    cues: [cue(5, 'evade-start'), cue(10, left ? 'left-foot-plant' : 'right-foot-plant'), cue(11, 'evade-end')],
    travel: [[0, [0, 0, 0]], [4, [0, 0, 0]], [11, [side*.98, 0, 0]], [18, [side*1.1, 0, 0]]] });
}

function tumble(angle: number, centerY: number): Pose {
  const c = Math.cos(angle), s = Math.sin(angle);
  const footY = Math.max(.16, centerY - 1.26*c - .14*s);
  const footZ = -1.26*s + .14*c;
  const handY = centerY - .41*c - .52*s;
  const handZ = -.41*s + .52*c;
  return {
    body: joint(0, centerY - 1.36 - .825*c, -.825*s, angle),
    leftHand: joint(-.08, handY-.98, handZ-.4, angle, -.15, .16),
    rightHand: joint(.08, handY-.98, handZ-.4, angle, .15, -.16),
    leftFoot: joint(-.12, footY-.16, footZ-.14, angle, -.13), rightFoot: joint(.12, footY-.16, footZ-.14, angle, .13),
    leftCoat: joint(0, 0, 0, .25*s, 0, -.23), rightCoat: joint(0, 0, 0, .25*s, 0, .23),
    sword: 'back', shield: 'back', face: 'effort',
  };
}

const rollStart: Pose = { ...shieldLow, sword: 'back', shield: 'back' };
const rollSettle: Pose = {
  ...rollStart, body: joint(0, -.2, .1, Math.PI*2+.19),
  leftHand: joint(-.18, .05, .27, Math.PI*2), rightHand: joint(.23, .12, .17, Math.PI*2),
  leftFoot: joint(-.12, 0, .31, Math.PI*2), rightFoot: joint(.12, .09, -.23, Math.PI*2), face: 'focused',
};
const backpedalRight: Pose = {
  ...guard, body: joint(-.03, -.075, -.09, -.02, .12, -.085),
  rightFoot: joint(.2, .18, -.64, -.34, .24), leftFoot: joint(-.21, 0, .27, .14, -.18),
  leftHand: joint(.31, .95, .91, -.09, -.2, .12),
};
const backpedalLeft: Pose = {
  ...guard, body: joint(-.17, -.075, -.12, -.04, .12, .13),
  leftFoot: joint(-.22, .21, -.28, -.43, -.24), rightFoot: joint(.2, 0, .02, .13, .2),
  rightHand: joint(.34, .25, .2, .34, .16, -.47),
};

export const defenseClips = [
  defineClip({ id: 'guard-raise', label: 'Raise guard', frames: 15,
    keys: [key(0, shieldLow), key(6, liftShield), key(11, guard), key(15, guard)],
    cues: [cue(11, 'guard-ready'), cue(11, 'left-foot-plant')] }),
  defineClip({ id: 'guard-hold', label: 'Hold guard', frames: 32, playback: 'loop',
    keys: [key(0, guard), key(16, { ...guard,
      body: joint(-.11, -.105, -.08, .1, .13, .07), leftHand: joint(.28, 1.01, .92, -.09, -.19, .13) }), key(32, guard)] }),
  defineClip({ id: 'guard-lower', label: 'Lower guard', frames: 16,
    keys: [key(0, guard), key(6, { ...liftShield, leftFoot: guard.leftFoot }), key(16, shieldLow)], cues: [cue(6, 'guard-lowered')] }),
  guardStrafe(-1), guardStrafe(1),
  defineClip({ id: 'guard-backpedal', label: 'Guarded backpedal', frames: 24, playback: 'loop',
    keys: [key(0, guard), key(5, backpedalRight), key(9, { ...backpedalRight,
      body: joint(-.015, -.16, -.11, .08, .12, -.04), rightFoot: joint(.2, 0, -.67, 0, .24) }), key(15, backpedalLeft),
    key(19, { ...backpedalLeft, body: joint(-.15, -.16, -.11, .06, .12, .1), leftFoot: joint(-.22, 0, -.32, 0, -.24) }), key(24, guard)],
    cues: [cue(9, 'right-foot-plant'), cue(19, 'left-foot-plant')], travel: [[0, [0, 0, 0]], [24, [0, 0, -.88]]] }),
  defineClip({ id: 'guard-block-recoil', label: 'Block recoil', frames: 19,
    keys: [key(0, guard), key(4, { ...guard, leftHand: joint(.25, .99, 1.03, -.07, -.15, .14) }),
      key(6, recoil), key(9, recoil), key(19, guard)], cues: [cue(5, 'shield-contact'), cue(15, 'left-foot-plant')] }),
  defineClip({ id: 'guard-parry', label: 'Parry', frames: 21,
    keys: [key(0, guard), key(4, parryWind), key(7, parryCut), key(11, riposteStart), key(21, guard)],
    cues: [cue(7, 'blade-deflect'), cue(11, 'riposte-ready')] }),
  defineClip({ id: 'guard-shield-bash', label: 'Shield bash', frames: 24,
    keys: [key(0, guard), key(7, bashWind), key(10, bashHit), key(14, bashHit), key(24, guard)],
    cues: [cue(10, 'shield-contact'), cue(10, 'left-foot-plant')], travel: [[0, [0, 0, 0]], [14, [0, 0, .56]], [24, [0, 0, .56]]] }),
  sideDodge(-1), sideDodge(1),
  defineClip({ id: 'dodge-backstep', label: 'Backstep', frames: 21,
    keys: [key(0, shieldLow), key(4, { ...guard, body: joint(-.05, -.25, -.08, .25, .09, .09) }),
      key(8, { ...guard, body: joint(-.02, .06, -.18, -.19, .11, .08),
        leftFoot: joint(-.2, .23, .17, .27, -.15), rightFoot: joint(.24, .27, -.47, -.34, .25),
        leftHand: joint(.18, .8, .92, -.14, -.14, .24), rightHand: joint(.43, .32, -.11, .14, .11, -.56) }),
      key(13, { ...guard, body: joint(-.12, -.19, -.15, .1, .11, .09), rightFoot: joint(.24, 0, -.52, 0, .26) }), key(21, shieldLow)],
    cues: [cue(6, 'evade-start'), cue(13, 'right-foot-plant'), cue(14, 'evade-end')],
    travel: [[0, [0, 0, 0]], [4, [0, 0, 0]], [13, [0, 0, -.94]], [21, [0, 0, -1.07]]] }),
  defineClip({ id: 'dodge-forward-roll', label: 'Forward roll', frames: 30,
    keys: [key(0, rollStart), key(5, { ...rollStart, body: joint(0, -.24, .07, .27),
      leftHand: joint(-.12, .1, .43, .25), rightHand: joint(.12, .1, .43, .25) }),
    key(9, tumble(.85, 1.48)), key(13, tumble(2.16, 1.47)), key(16, tumble(3.25, 1.44)),
    key(20, tumble(4.62, 1.48)), key(24, tumble(5.76, 1.58)), key(27, rollSettle),
    key(30, { ...rollStart, body: joint(.04, -.08, 0, Math.PI*2+.09, -.12, -.05),
      leftHand: joint(-.13, -.1, .15, Math.PI*2+.12, -.32, .27), rightHand: joint(.18, .19, .28, Math.PI*2+.37, 0, -.38),
      leftFoot: joint(-.16, 0, .26, Math.PI*2, -.15), rightFoot: joint(.18, 0, -.26, Math.PI*2, .28) })],
    cues: [cue(8, 'evade-start'), cue(16, 'roll-midpoint'), cue(24, 'evade-end'), cue(27, 'feet-plant')],
    travel: [[0, [0, 0, 0]], [5, [0, 0, 0]], [24, [0, 0, 1.5]], [30, [0, 0, 1.68]]] }),
];
