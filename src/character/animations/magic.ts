import { cue, defineClip, joint, key, type Pose } from './model';
import { swordReady } from './sword';

const ready: Pose = {
  body: joint(0, -.03, -.02, .06, -.1, -.055),
  leftHand: joint(-.1, .23, .28, -.42, -.07, .18), rightHand: joint(.03, .24, .49, -.55, .09, -.18),
  leftFoot: joint(-.11, 0, .27, 0, -.19), rightFoot: joint(.16, 0, -.23, 0, .22), face: 'focused',
};
const aim: Pose = {
  ...ready, body: joint(.08, -.1, .04, .14, -.15, -.07),
  rightHand: joint(-.42, .53, 1.04, -.32, .13, -.25), leftHand: joint(-.13, .21, -.06, -.42, .12, .22),
};
const boltWindup: Pose = {
  ...ready, body: joint(.09, -.12, -.11, -.07, -.27, -.11),
  rightHand: joint(.21, .69, -.35, -.69, -.27, -.63), leftHand: joint(-.02, .39, .58, -.35, -.18, .11),
};
const boltStrike: Pose = {
  ...aim, body: joint(.04, -.07, .18, .19, .045, -.03),
  rightHand: joint(-.41, .52, 1.54, -.66, .15, -.27), leftHand: joint(-.34, .19, -.37, -.2, .13, .32),
  leftFoot: joint(-.13, 0, .37, 0, -.18), rightFoot: joint(.18, .09, -.29, -.28, .23),
  rightCoat: joint(0, 0, 0, .48, -.07, .19), face: 'effort',
};
const lobCoil: Pose = {
  ...ready, body: joint(.11, .07, -.09, -.17, -.28, -.13),
  rightHand: joint(.2, 1.71, -.15, -.84, -.17, -.44), leftHand: joint(-.13, .32, .61, -.31, .11, .24),
  rightCoat: joint(0, 0, 0, -.29, -.21, .23),
};
const lobThrow: Pose = {
  ...ready, body: joint(.02, .035, .08, .19, .11, .08),
  rightHand: joint(-.38, 1.39, 1.01, 1.01, .2, .14), leftHand: joint(-.27, -.04, -.33, -.19, .06, .35),
  rightFoot: joint(.16, .13, -.34, -.35, .24), rightCoat: joint(0, 0, 0, .48, .13, .24), face: 'effort',
};
const spread: Pose = {
  ...ready, body: joint(0, -.08, -.04, -.07, 0, 0),
  leftHand: joint(-.48, .75, .52, -.34, -.65, .37), rightHand: joint(.48, .75, .52, -.34, .65, -.37),
  leftFoot: joint(-.21, 0, .14, 0, -.22), rightFoot: joint(.21, 0, -.17, 0, .24),
};
const charged: Pose = {
  ...spread, body: joint(-.02, -.17, -.05, .13, 0, -.045),
  leftHand: joint(.52, .48, 1.06, -.25, -.53, .43), rightHand: joint(-.49, .64, 1.15, -.3, .59, -.39),
  leftCoat: joint(0, 0, 0, .24, .17, -.25), rightCoat: joint(0, 0, 0, .23, -.08, .26),
};
const chargedRelease: Pose = {
  ...charged, body: joint(.03, -.08, .2, .24, .1, .06),
  leftHand: joint(.23, .24, 1.18, -.36, -.09, .32), rightHand: joint(-.19, .88, 1.48, -.42, .19, -.3),
  leftFoot: joint(-.21, 0, .4, 0, -.23), rightFoot: joint(.22, .15, -.37, -.31, .23),
  leftCoat: joint(0, 0, 0, .54, .08, -.29), rightCoat: joint(0, 0, 0, .56, -.07, .33), face: 'effort',
};
const skyGather: Pose = {
  ...spread, body: joint(-.04, .13, -.12, -.17, -.14, -.11),
  leftHand: joint(-.39, 1.47, .46, -.26, -.31, .27), rightHand: joint(.11, 1.7, .62, -.39, .4, -.19),
  leftCoat: joint(0, 0, 0, -.32, -.03, -.23), rightCoat: joint(0, 0, 0, -.27, .1, .3),
};
const groundStrike: Pose = {
  ...spread, body: joint(-.12, -.38, .2, .35, .13, .14),
  leftHand: joint(.39, -.63, 1.03, 1.07, .1, .42), rightHand: joint(.54, -.22, .63, -.22, .22, -.44),
  leftFoot: joint(-.25, 0, .48, 0, -.24), rightFoot: joint(.27, 0, -.29, -.16, .25),
  leftCoat: joint(0, 0, 0, .56, .04, -.35), rightCoat: joint(0, 0, 0, .45, -.12, .28), face: 'effort',
};
const channel: Pose = {
  ...chargedRelease, body: joint(.1, -.13, .09, .17, .08, -.095),
  leftHand: joint(.19, .64, .98, -.49, -.34, .32), rightHand: joint(-.34, .78, 1.52, -.71, .11, -.14),
  leftFoot: joint(-.22, 0, .44, 0, -.24), rightFoot: joint(.17, 0, -.45, 0, .27), face: 'focused',
};
const wardFold: Pose = {
  ...spread, body: joint(-.05, -.19, -.14, -.1, -.07, -.1),
  leftHand: joint(.46, .8, 1.03, -.74, -.31, .34), rightHand: joint(-.44, .38, 1.05, -.42, .33, -.2),
};
const wardOpen: Pose = {
  ...spread, body: joint(-.03, -.1, -.13, -.18, .08, .05),
  leftHand: joint(-.61, .7, .62, -.62, -.19, .21), rightHand: joint(.5, .96, .7, -.54, .26, -.22),
  leftCoat: joint(0, 0, 0, -.21, -.11, -.34), rightCoat: joint(0, 0, 0, -.23, .12, .32), face: 'focused',
};
const healGather: Pose = {
  ...ready, body: joint(0, -.04, 0, .1, 0, .02),
  leftHand: joint(.61, .3, .76, -1.05, -.06, .35), rightHand: joint(-.61, .34, .8, -1.0, .08, -.37), face: 'blink',
};
const healLift: Pose = {
  ...ready, body: joint(0, .045, -.09, -.11, .03, -.035),
  leftHand: joint(.16, .78, 1.0, -1.1, -.23, .22), rightHand: joint(-.11, .8, .94, -1.08, .26, -.24),
  leftCoat: joint(0, 0, 0, -.18, -.04, -.14), rightCoat: joint(0, 0, 0, -.18, .03, .16), face: 'happy',
};
const enchantHold: Pose = {
  ...swordReady, body: joint(.08, -.05, .03, .08, -.11, -.09),
  rightHand: joint(.09, .36, .71, .16, -.04, -.19), leftHand: joint(.63, .23, .91, -.88, -.08, .52),
};
const enchantTrace: Pose = {
  ...enchantHold, body: joint(.07, .055, .01, -.13, -.15, -.07),
  rightHand: joint(.16, .4, .69, .17, -.02, -.18), leftHand: joint(2.29, 1.47, 1.17, -.79, -.06, .47),
  rightCoat: joint(0, 0, 0, -.1, -.1, .17), face: 'effort',
};
const summonTrace: Pose = {
  ...spread, body: joint(-.08, -.24, .07, .27, -.21, -.11),
  leftHand: joint(-.44, -.22, .54, .84, -.08, .28), rightHand: joint(-.7, -.21, 1.21, .9, .18, -.29),
  leftCoat: joint(0, 0, 0, .36, -.19, -.21), rightCoat: joint(0, 0, 0, .29, -.14, .19),
};
const summonPress: Pose = {
  ...summonTrace, body: joint(.04, -.25, .1, .23, .14, .08),
  leftHand: joint(.19, -.38, 1.15, .83, -.07, .37), rightHand: joint(.09, -.34, .95, .91, .19, -.24),
  leftCoat: joint(0, 0, 0, .3, .17, -.24), rightCoat: joint(0, 0, 0, .35, .13, .21), face: 'effort',
};
const blinkCoil: Pose = {
  ...ready, body: joint(0, -.2, -.08, .16, -.19, -.13),
  leftHand: joint(.27, .52, .76, -.49, -.08, .26), rightHand: joint(-.24, .49, .71, -.48, .18, -.27),
  leftFoot: joint(-.06, 0, .12, 0, -.18), rightFoot: joint(.08, 0, -.08, 0, .2), face: 'blink',
};
const blinkLift: Pose = {
  ...blinkCoil, body: joint(.025, .16, .07, -.16, .16, .13),
  leftHand: joint(.03, .88, .93, -.72, -.22, .27), rightHand: joint(.12, .83, .22, -.61, .12, -.35),
  leftFoot: joint(-.09, .25, .27, .1, -.1), rightFoot: joint(.12, .32, -.19, -.18, .24),
  leftCoat: joint(0, 0, 0, .31, .33, -.28), rightCoat: joint(0, 0, 0, .33, -.12, .36),
};
const blinkCatch: Pose = {
  ...ready, body: joint(-.04, -.16, .045, .17, .13, .09),
  leftHand: joint(-.24, .29, .61, -.45, -.18, .29), rightHand: joint(.29, .38, .53, -.28, .15, -.15),
  leftFoot: joint(-.17, 0, .28, 0, -.2), rightFoot: joint(.26, .07, -.19, -.08, .23),
  leftCoat: joint(0, 0, 0, .25, -.16, -.28), rightCoat: joint(0, 0, 0, .23, .21, .3),
};
const interrupted: Pose = {
  ...spread, body: joint(.17, -.14, -.18, -.23, -.24, -.23),
  leftHand: joint(-.23, .3, 1.11, -.1, -.35, .37), rightHand: joint(.51, .93, -.16, -.75, .17, -.48),
  leftFoot: joint(-.26, .15, .37, .28, -.25), rightFoot: joint(.32, 0, -.33, 0, .24),
  leftCoat: joint(0, 0, 0, -.32, -.24, -.22), rightCoat: joint(0, 0, 0, -.35, -.19, .33), face: 'hurt',
};

export const magicClips = [
  defineClip({ id: 'cast-aim', label: 'Aim spell', frames: 28, playback: 'loop',
    keys: [key(0, aim), key(14, { ...aim,
      body: joint(.07, -.065, .04, .13, -.14, -.06), rightHand: joint(-.41, .54, 1.03, -.31, .12, -.24) }), key(28, aim)] }),
  defineClip({ id: 'cast-bolt', label: 'Bolt', frames: 22, effects: ['fire-bolt', 'frost-shard'],
    keys: [key(0, aim), key(6, boltWindup), key(9, boltStrike), key(13, boltStrike), key(22, aim)], cues: [cue(9, 'release')] }),
  defineClip({ id: 'cast-lob', label: 'Lob an orb', frames: 28, effects: ['lobbed-orb'],
    keys: [key(0, ready), key(9, lobCoil), key(13, lobCoil), key(16, lobThrow), key(21, boltStrike), key(28, ready)],
    cues: [cue(16, 'release')] }),
  defineClip({ id: 'cast-charge', label: 'Charge spell', frames: 34, effects: ['charge-aura'],
    keys: [key(0, ready), key(8, spread), key(20, charged), key(26, { ...charged,
      body: joint(-.01, -.12, -.05, .1, .02, -.06), leftHand: joint(.49, .51, 1.04, -.26, -.55, .46) }), key(34, charged)],
    cues: [cue(8, 'effect-start'), cue(20, 'charge-ready')] }),
  defineClip({ id: 'cast-release', label: 'Charged release', frames: 27, effects: ['lightning-release'],
    keys: [key(0, charged), key(6, { ...charged,
      body: joint(-.01, -.2, -.13, -.12, -.12, -.09), leftHand: joint(.64, .53, .98, -.24, -.66, .64),
      rightHand: joint(-.65, .68, 1.01, -.43, .64, -.53) }), key(9, chargedRelease), key(16, spread), key(27, ready)],
    cues: [cue(9, 'release'), cue(9, 'left-foot-plant')] }),
  defineClip({ id: 'cast-ground-burst', label: 'Ground burst', frames: 33, effects: ['earth-burst'],
    keys: [key(0, ready), key(11, skyGather), key(15, skyGather), key(19, groundStrike), key(24, groundStrike), key(33, ready)],
    cues: [cue(19, 'release'), cue(19, 'ground-contact'), cue(19, 'left-foot-plant')] }),
  defineClip({ id: 'cast-channel', label: 'Sustain beam', frames: 36, playback: 'loop', effects: ['beam'],
    keys: [key(0, channel), key(10, { ...channel, body: joint(.07, -.088, .07, .14, .09, -.075) }),
      key(21, { ...channel, body: joint(.13, -.14, .1, .18, .1, -.105), rightHand: joint(-.33, .8, 1.53, -.73, .12, -.16) }),
      key(36, channel)], cues: [cue(0, 'effect-start')] }),
  defineClip({ id: 'cast-ward', label: 'Raise ward', frames: 36, effects: ['ward'],
    keys: [key(0, ready), key(9, wardFold), key(15, wardOpen), key(27, wardOpen), key(36, ready)],
    cues: [cue(15, 'release'), cue(28, 'effect-end')] }),
  defineClip({ id: 'cast-heal', label: 'Heal', frames: 42, effects: ['healing-pulse'],
    keys: [key(0, ready), key(11, healGather), key(19, healGather), key(25, healLift), key(33, healLift),
      key(42, { ...ready, face: 'happy' })], cues: [cue(25, 'release')] }),
  defineClip({ id: 'cast-enchant', label: 'Enchant blade', frames: 38, effects: ['enchantment'],
    keys: [key(0, swordReady), key(9, enchantHold), key(15, enchantHold), key(24, enchantTrace), key(29, enchantTrace), key(38, swordReady)],
    cues: [cue(15, 'effect-start'), cue(24, 'release')] }),
  defineClip({ id: 'cast-summon', label: 'Summon', frames: 41, effects: ['summon-ring'],
    keys: [key(0, ready), key(10, spread), key(17, summonTrace), key(25, summonPress), key(34, summonPress), key(41, ready)],
    cues: [cue(17, 'effect-start'), cue(25, 'release')] }),
  defineClip({ id: 'cast-blink-out', label: 'Blink out', frames: 23, effects: ['blink'],
    keys: [key(0, ready), key(8, blinkCoil), key(13, blinkLift), key(15, { ...blinkLift, hidden: true }),
      key(23, { ...blinkLift, hidden: true })], cues: [cue(11, 'effect-start'), cue(15, 'vanish')] }),
  defineClip({ id: 'cast-blink-in', label: 'Blink in', frames: 24, effects: ['blink'],
    keys: [key(0, { ...blinkLift, hidden: true }), key(6, { ...blinkLift, hidden: true }), key(7, blinkLift),
      key(12, blinkCatch), key(24, ready)], cues: [cue(0, 'effect-start'), cue(7, 'appear'), cue(12, 'left-foot-plant')] }),
  defineClip({ id: 'cast-interrupt', label: 'Interrupted cast', frames: 23, effects: ['fizzle'],
    keys: [key(0, charged), key(4, charged), key(7, interrupted), key(12, interrupted), key(23, ready)],
    cues: [cue(7, 'effect-start'), cue(7, 'cast-interrupted')] }),
];
