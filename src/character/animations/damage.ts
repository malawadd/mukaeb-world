import { cue, defineClip, joint, key, type Pose } from './model';

const downed: Pose = {
  body: joint(-.065, -.44, -.23, -1.55, -.06, .08),
  leftHand: joint(-.27, -.79, -.39, -.4, -.45, -.25), rightHand: joint(.34, -.79, -.75, -.32, .31, .36),
  leftFoot: joint(-.17, 0, .37, -.44, .03, -.26), rightFoot: joint(.27, 0, .27, -.37, -.06, .29),
  leftCoat: joint(0, 0, 0, .12, .08, -.15), rightCoat: joint(0, 0, 0, .14, -.09, .19), face: 'rest',
};

const flung: Pose = {
  body: joint(0, .22, -.11, -.62, -.08, -.2), leftFoot: joint(-.14, .23, .5, -.36), rightFoot: joint(.23, .34, .34, -.45),
  leftHand: joint(-.52, .45, -.49, -.52, 0, -.39), rightHand: joint(.49, .32, -.63, -.48, 0, .35),
  leftCoat: joint(0, 0, 0, .31, 0, -.14), rightCoat: joint(0, 0, 0, .38, 0, .19), face: 'hurt',
};

const staggerCatch: Pose = {
  body: joint(.14, -.19, -.04, .14, .09, -.16), leftFoot: joint(-.19, .09, .27, -.24), rightFoot: joint(.29, 0, -.47),
  leftHand: joint(-.22, .11, .41, .31, .08, -.28), rightHand: joint(.33, .2, -.06, -.31, .02, .55),
  leftCoat: joint(0, 0, 0, .18, .06, -.24), rightCoat: joint(0, 0, 0, .24, -.03, .29), face: 'effort',
};

export const damageClips = [
  defineClip({
    id: 'flinch', label: 'Light flinch', frames: 13,
    keys: [key(0, {}),
      key(3, { body: joint(.095, -.035, -.16, -.29, .15, -.19), leftHand: joint(-.1, .31, .14, -.2), rightHand: joint(.27, .23, -.28, -.35), leftFoot: joint(-.035), rightFoot: joint(.035), face: 'hurt' }),
      key(6, { body: joint(.04, -.12, -.08, .055, .07, -.11), leftHand: joint(.04, .12, .25), rightHand: joint(.13, .18, .04), face: 'hurt' }), key(13, {})],
    cues: [cue(3, 'hit-recoil')],
  }),
  defineClip({
    id: 'stagger', label: 'Heavy stagger', frames: 28,
    keys: [key(0, {}),
      key(4, { ...flung, body: joint(-.13, -.075, -.1, -.46, -.17, .25), leftFoot: joint(-.13, 0, -.22), rightFoot: joint(.09, .29, .29), face: 'hurt' }),
      key(10, staggerCatch),
      key(16, { ...staggerCatch, body: joint(-.12, -.09, -.04, .19, -.08, .17), leftFoot: joint(-.27, 0, -.21), rightFoot: joint(.23, .19, -.28), leftHand: joint(-.28, .13, .14), rightHand: joint(.22, -.06, .49) }),
      key(22, { body: joint(.02, -.11, -.025, .18), leftFoot: joint(-.11, 0, -.13), rightFoot: joint(.1, 0, .12), leftHand: joint(-.14, -.13, .1), rightHand: joint(.14, -.13, .16) }), key(28, {})],
    cues: [cue(4, 'hit-recoil'), cue(10, 'right-foot-plant'), cue(16, 'left-foot-plant'), cue(24, 'balance-recovered')],
    travel: [[0, [0, 0, 0]], [10, [0, 0, -.57]], [16, [0, 0, -.88]], [28, [0, 0, -.93]]],
  }),
  defineClip({
    id: 'guard-break', label: 'Guard break', frames: 27,
    keys: [key(0, { body: joint(0, -.12, 0, .16), leftHand: joint(.15, .26, .57, .11, .09, .1), rightHand: joint(.07, .22, .28, -.26, -.12, -.19), sword: 'hand', shield: 'hand', face: 'focused' }),
      key(5, { ...flung, body: joint(.105, -.13, -.09, -.39, .23, -.21), leftHand: joint(-.43, .72, -.04, -.6, .45, -.48), rightHand: joint(.31, .12, -.24, -.1, -.38, .43), leftFoot: joint(-.08, 0, .21), sword: 'hand', shield: 'hand' }),
      key(12, { ...staggerCatch, body: joint(.16, -.22, -.02, .29, -.21, -.2), leftHand: joint(-.39, -.285, .02, .27, .31, -.21), rightHand: joint(.25, -.16, .29, .27, -.13, .32), sword: 'hand', shield: 'hand' }),
      key(20, { ...staggerCatch, body: joint(.046, -.14, 0, .17), rightFoot: joint(.15, 0, -.22), sword: 'hand', shield: 'hand' }),
      key(27, { body: joint(0, -.12, 0, .16), leftHand: joint(.15, .26, .57, .11, .09, .1), rightHand: joint(.07, .22, .28, -.26, -.12, -.19), sword: 'hand', shield: 'hand', face: 'focused' })],
    cues: [cue(5, 'guard-break'), cue(12, 'right-foot-brace'), cue(27, 'guard-recovered')],
    travel: [[0, [0, 0, 0]], [10, [0, 0, -.53]], [27, [0, 0, -.58]]],
  }),
  defineClip({
    id: 'knockback', label: 'Airborne knockback', frames: 25,
    keys: [key(0, {}), key(5, flung),
      key(11, { ...flung, body: joint(.04, .4, -.13, -.76, .06, .14), leftFoot: joint(-.24, .51, .41, -.52), rightFoot: joint(.12, .65, .19, -.58), leftHand: joint(-.36, .51, -.43), rightHand: joint(.25, .56, -.52) }),
      key(17, staggerCatch), key(21, { ...staggerCatch, body: joint(.09, -.12, -.01, .17, .04, -.07), rightFoot: joint(.19, 0, -.23), leftFoot: joint(-.13, 0, .15) }), key(25, {})],
    cues: [cue(4, 'knockback-launch'), cue(17, 'right-foot-plant'), cue(21, 'left-foot-plant')],
    travel: [[0, [0, 0, 0]], [5, [0, .27, -.5]], [11, [0, .54, -1.26]], [17, [0, 0, -1.91]], [25, [0, 0, -2.12]]],
  }),
  defineClip({
    id: 'knockdown', label: 'Knockdown', frames: 27,
    keys: [key(0, {}), key(5, flung),
      key(10, { ...flung, body: joint(-.08, .08, -.24, -1.01, -.05, .13), leftFoot: joint(-.09, .33, .43, -.5), rightFoot: joint(.16, .17, .41, -.43) }),
      key(15, { ...downed, leftHand: joint(-.3, -.7, -.58, -.21), rightHand: joint(.42, -.77, -.95, -.19), rightFoot: joint(.36, .13, .3, -.64), face: 'hurt' }),
      key(20, { ...downed, body: joint(-.06, -.38, -.21, -1.48, -.06, .11) }), key(27, downed)],
    cues: [cue(5, 'knockdown-launch'), cue(15, 'body-ground-impact'), cue(23, 'downed')],
    travel: [[0, [0, 0, 0]], [6, [0, .11, -.44]], [15, [0, 0, -1.06]], [27, [0, 0, -1.12]]],
  }),
  defineClip({
    id: 'downed', label: 'Downed hold', frames: 1, playback: 'hold', keys: [key(0, downed), key(1, downed)],
  }),
  defineClip({
    id: 'get-up', label: 'Get up', frames: 30,
    keys: [key(0, downed),
      key(7, { ...downed, body: joint(-.19, -.36, -.15, -1.23, -.15, .23), leftHand: joint(-.19, -.79, -.16, .3), rightHand: joint(.23, -.35, -.38), leftFoot: joint(-.1, .08, .25), face: 'effort' }),
      key(15, { ...downed, body: joint(-.11, -.19, .045, -.52, -.09, .23), leftHand: joint(-.19, -.79, -.16, .3), rightHand: joint(.12, -.18, .48), leftFoot: joint(-.12, 0, .2), rightFoot: joint(.19, .13, .11), face: 'effort' }),
      key(21, { ...staggerCatch, body: joint(.015, -.16, .02, .19, 0, -.05), leftHand: joint(-.17, -.35, .22), rightHand: joint(.17, -.22, .2), leftFoot: joint(-.11, 0, .09), rightFoot: joint(.17, 0, -.1) }), key(30, {})],
    cues: [cue(7, 'left-hand-brace'), cue(15, 'left-foot-plant'), cue(19, 'left-hand-release'), cue(21, 'right-foot-plant')],
  }),
  defineClip({
    id: 'defeat', label: 'Defeat', frames: 40,
    keys: [key(0, {}),
      key(7, { body: joint(.05, -.26, 0, .14, .12, -.21), leftFoot: joint(-.12, 0, .2), rightFoot: joint(.15, 0, -.2), leftHand: joint(-.4, -.32, .03), rightHand: joint(.38, -.23, -.12), face: 'hurt' }),
      key(16, { body: joint(.17, -.33, -.04, -.57, .21, -.42), leftFoot: joint(-.3, .03, .27), rightFoot: joint(.29, .15, .14), leftHand: joint(-.4, -.38, -.38), rightHand: joint(.41, -.48, -.51), face: 'hurt' }),
      key(25, { ...downed, body: joint(.15, -.36, -.23, -1.5, -.14, -.27), leftHand: joint(-.46, -.77, -.48), rightHand: joint(.41, -.78, -.74), leftFoot: joint(-.32, 0, .48), rightFoot: joint(.39, .04, .21) }),
      key(40, { ...downed, body: joint(.15, -.4, -.23, -1.53, -.14, -.2), leftHand: joint(-.46, -.79, -.48), rightHand: joint(.41, -.79, -.74), leftFoot: joint(-.32, 0, .48), rightFoot: joint(.39, 0, .21) })],
    cues: [cue(16, 'collapse'), cue(25, 'body-ground-impact'), cue(36, 'defeat-settled')],
  }),
];
