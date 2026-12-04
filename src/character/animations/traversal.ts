import { cue, defineClip, joint, key, type Pose } from './model';

const gather: Pose = {
  body: joint(0, -.21, -.07, .18, 0, -.035), leftFoot: joint(-.07, 0, .13), rightFoot: joint(.10, 0, -.14),
  leftHand: joint(-.15, -.02, -.33, .22), rightHand: joint(.18, .015, -.47, .28),
  leftCoat: joint(0, 0, 0, -.18), rightCoat: joint(0, 0, 0, -.19), face: 'focused',
};

const launch: Pose = {
  body: joint(0, .17, 0, .16, -.05), leftFoot: joint(-.06, .2, .23, -.36), rightFoot: joint(.09, .07, -.23, .29),
  leftHand: joint(-.19, .56, .56, -.22), rightHand: joint(.13, .68, .41, -.28),
  leftCoat: joint(0, 0, 0, -.24), rightCoat: joint(0, 0, 0, -.32), face: 'effort',
};

const drop: Pose = {
  body: joint(0, .10, 0, .09, 0, -.08), leftFoot: joint(-.2, .16, .23, -.17), rightFoot: joint(.23, .2, -.13, .32),
  leftHand: joint(-.55, .86, .02, -.44, 0, -.28), rightHand: joint(.53, .79, -.14, -.39, 0, .25),
  leftCoat: joint(0, 0, 0, .25), rightCoat: joint(0, 0, 0, .3), face: 'effort',
};

const hang: Pose = {
  body: joint(0, -.13, .12, .13), leftFoot: joint(-.05, .24, .13, .45), rightFoot: joint(.11, .08, .2, .25),
  leftHand: joint(-.18, 1.39, .99, -.26), rightHand: joint(.18, 1.39, .99, -.26), face: 'effort',
};

const chestToLedge: Pose = {
  body: joint(0, .21, .27, .33, 0, .11), leftFoot: joint(-.15, .53, .29, .52), rightFoot: joint(.13, .38, .33, .39),
  leftHand: joint(-.18, .94, .99, -.43), rightHand: joint(.18, .94, .99, -.43),
  leftCoat: joint(0, 0, 0, -.33, 0, -.14), rightCoat: joint(0, 0, 0, -.31, 0, .17), face: 'effort',
};

const shallowStroke: Pose = {
  body: joint(0, -.02, .02, .6, -.12, .13), leftFoot: joint(-.04, .29, -.37, .45), rightFoot: joint(.04, .19, -.34, .22),
  leftHand: joint(-.25, .55, 1.26, .15, 0, -.29), rightHand: joint(.47, -.34, -.61, .36, 0, .33),
  leftCoat: joint(0, 0, 0, -.41), rightCoat: joint(0, 0, 0, -.5), face: 'focused',
};

export const traversalClips = [
  defineClip({
    id: 'jump-takeoff', label: 'Jump takeoff', frames: 14,
    keys: [key(0, {}), key(6, gather), key(9, { ...gather, body: joint(0, -.14, -.055, .25), face: 'effort' }), key(14, launch)],
    cues: [cue(7, 'feet-braced'), cue(12, 'takeoff')],
    travel: [[0, [0, 0, 0]], [11, [0, 0, .1]], [14, [0, .31, .39]]],
  }),
  defineClip({
    id: 'jump-airborne', label: 'Airborne', frames: 16,
    keys: [key(0, launch),
      key(7, { body: joint(0, .4, .025, -.12, -.1, .1), leftFoot: joint(-.12, .64, .51, -.37), rightFoot: joint(.05, .45, -.32, .42),
        leftHand: joint(-.28, .8, .43, -.29), rightHand: joint(.23, .66, .25, -.22), leftCoat: joint(0, 0, 0, -.24), rightCoat: joint(0, 0, 0, -.18), face: 'happy' }),
      key(16, drop)],
    cues: [cue(7, 'jump-apex')], travel: [[0, [0, 0, 0]], [7, [0, .72, .61]], [16, [0, .6, 1.35]]],
  }),
  defineClip({
    id: 'fall', label: 'Fall', frames: 20, playback: 'loop',
    keys: [key(0, drop), key(6, { ...drop, body: joint(-.03, .11, 0, .16, -.09, .11), leftHand: joint(-.28, .83, -.26), rightHand: joint(.27, .93, -.12), face: 'hurt' }),
      key(14, { ...drop, body: joint(.02, .075, 0, .045, .1, -.11), leftFoot: joint(-.22, .22, -.18), rightFoot: joint(.22, .1, .28), face: 'hurt' }), key(20, drop)],
    travel: [[0, [0, 0, 0]], [20, [0, -1.35, .22]]],
  }),
  defineClip({
    id: 'land-soft', label: 'Soft landing', frames: 14,
    keys: [key(0, drop),
      key(4, { ...gather, body: joint(0, -.15, .07, .22, 0, .09), leftFoot: joint(-.14, 0, .26), rightFoot: joint(.1, .07, -.12), leftHand: joint(-.39, .15, .18), rightHand: joint(.25, .07, .16) }),
      key(8, { body: joint(.04, -.035, .03, .1), leftFoot: joint(-.13, 0, .26), rightFoot: joint(.05, 0, -.05), leftCoat: joint(0, 0, 0, .15), rightCoat: joint(0, 0, 0, .18) }), key(14, {})],
    cues: [cue(4, 'left-foot-plant'), cue(7, 'right-foot-plant')],
    travel: [[0, [0, 0, 0]], [4, [0, -.24, .28]], [14, [0, -.24, .37]]],
  }),
  defineClip({
    id: 'land-hard', label: 'Hard landing', frames: 24,
    keys: [key(0, drop),
      key(5, { body: joint(0, -.35, .1, .31, 0, -.13), leftFoot: joint(-.28, 0, .31), rightFoot: joint(.27, 0, -.19), leftHand: joint(-.3, -.49, .54, .6), rightHand: joint(.28, -.47, .51, .4), leftCoat: joint(0, 0, 0, .14, 0, -.27), rightCoat: joint(0, 0, 0, .13, 0, .29), face: 'effort' }),
      key(11, { body: joint(0, -.26, .09, .23, 0, -.11), leftFoot: joint(-.28, 0, .31), rightFoot: joint(.27, 0, -.19), leftHand: joint(-.23, -.39, .45), rightHand: joint(.24, -.32, .43), leftCoat: joint(0, 0, 0, .34), rightCoat: joint(0, 0, 0, .37), face: 'hurt' }),
      key(17, { body: joint(.02, -.04, 0, .065), leftFoot: joint(-.18, 0, .23), rightFoot: joint(.15, .1, -.13), face: 'focused' }), key(24, {})],
    cues: [cue(5, 'feet-plant'), cue(6, 'landing-impact')],
    travel: [[0, [0, 0, 0]], [5, [0, -.31, .35]], [24, [0, -.31, .5]]],
  }),
  defineClip({
    id: 'ledge-grab', label: 'Ledge grab', frames: 16,
    keys: [key(0, drop), key(6, { ...drop, body: joint(0, .12, .04, .12, 0, -.14), rightHand: joint(.1, 1.39, .99, -.19), leftHand: joint(-.23, .96, .55), face: 'focused' }),
      key(9, { ...hang, body: joint(.03, -.19, .13, .2, 0, -.11), leftFoot: joint(-.18, .15, .31), rightFoot: joint(.13, .04, -.12) }), key(16, hang)],
    cues: [cue(6, 'right-hand-grip'), cue(9, 'left-hand-grip')],
    travel: [[0, [0, 0, 0]], [6, [0, -.17, .25]], [16, [0, -.17, .25]]],
  }),
  defineClip({
    id: 'climb', label: 'Climb wall', frames: 30, playback: 'loop',
    keys: [key(0, hang),
      key(7, { ...hang, body: joint(.08, .025, .10, .09, 0, -.12), rightHand: joint(.35, 1.98, .99, -.29), leftHand: joint(-.18, 1.18, .99), leftFoot: joint(-.09, .1, .24, .44), rightFoot: joint(.1, .54, .32, .36) }),
      key(14, { ...hang, body: joint(.058, -.03, .18, .17, 0, -.08), rightHand: joint(.35, 1.77, .99), leftHand: joint(-.18, .97, .99), leftFoot: joint(-.09, .07, .24, .46), rightFoot: joint(.1, .35, .32, .38) }),
      key(21, { ...hang, body: joint(-.075, .05, .10, .105, 0, .11), rightHand: joint(.35, 1.56, .99), leftHand: joint(-.36, 1.96, .99, -.31), leftFoot: joint(-.14, .52, .35, .43), rightFoot: joint(.11, .12, .27, .36) }), key(30, hang)],
    cues: [cue(7, 'right-hand-grip'), cue(12, 'right-foot-plant'), cue(21, 'left-hand-grip'), cue(25, 'left-foot-plant')],
    travel: [[0, [0, 0, 0]], [30, [0, .9, 0]]],
  }),
  defineClip({
    id: 'mantle', label: 'Mantle over ledge', frames: 26,
    keys: [key(0, hang), key(9, chestToLedge),
      key(15, { ...chestToLedge, body: joint(-.05, .4, .31, .48, 0, .10), leftFoot: joint(-.18, .61, .42, -.36), rightFoot: joint(.04, .38, .1, .51), leftHand: joint(-.04, .57, .79, -.36), rightHand: joint(.13, .58, .81, -.37) }),
      key(21, { ...gather, body: joint(0, -.10, .11, .24, 0, .038), leftFoot: joint(-.16, 0, .24), rightFoot: joint(.09, .13, -.13) }), key(26, {})],
    cues: [cue(0, 'both-hands-gripped'), cue(15, 'left-foot-mantle-plant'), cue(18, 'hands-release'), cue(21, 'ledge-cleared')],
    travel: [[0, [0, 0, 0]], [9, [0, .48, .1]], [15, [0, .8, .25]], [26, [0, 1.07, 1.25]]],
  }),
  defineClip({
    id: 'vault', label: 'One-hand vault', frames: 23,
    keys: [key(0, gather),
      key(7, { ...launch, body: joint(-.14, .31, .1, .49, 0, .23), leftHand: joint(-.18, .04, .98, .44), rightHand: joint(.4, .62, -.22), leftFoot: joint(.34, .47, -.12), rightFoot: joint(.28, .38, -.26) }),
      key(12, { ...launch, body: joint(-.07, .38, .11, .35, 0, -.35), leftHand: joint(-.13, -.01, .32), rightHand: joint(.26, .56, .21), leftFoot: joint(.19, .41, .3, -.3), rightFoot: joint(.32, .62, .42, -.54) }),
      key(18, { ...gather, body: joint(.08, -.14, .08, .2), leftFoot: joint(-.03, .08, -.12), rightFoot: joint(.19, 0, .23) }), key(23, {})],
    cues: [cue(5, 'takeoff'), cue(7, 'left-hand-vault-contact'), cue(12, 'left-hand-release'), cue(18, 'right-foot-plant')],
    travel: [[0, [0, 0, 0]], [7, [0, .49, .44]], [12, [0, .61, 1.06]], [18, [0, 0, 2.05]], [23, [0, 0, 2.32]]],
  }),
  defineClip({
    id: 'glide', label: 'Glide', frames: 32, playback: 'loop',
    keys: [key(0, glidePose(0)), key(8, glidePose(.12)), key(16, glidePose(0)), key(24, glidePose(-.12)), key(32, glidePose(0))],
    travel: [[0, [0, 0, 0]], [32, [0, -.35, 2.66]]],
  }),
  defineClip({
    id: 'swim', label: 'Alternating swim stroke', frames: 30, playback: 'loop',
    keys: [key(0, shallowStroke),
      key(8, { ...shallowStroke, body: joint(0, -.11, .04, .65, 0, -.08), leftHand: joint(-.58, -.31, .22), rightHand: joint(.43, .2, .07), leftFoot: joint(-.07, .22, -.41), rightFoot: joint(.04, .35, -.31) }),
      key(15, { ...shallowStroke, body: joint(0, -.04, .04, .60, .12, -.13), leftHand: joint(-.47, -.34, -.61), rightHand: joint(.25, .55, 1.26, .15, 0, .29) }),
      key(23, { ...shallowStroke, body: joint(0, -.11, .04, .65, 0, .08), leftHand: joint(-.43, .2, .07), rightHand: joint(.58, -.31, .22), leftFoot: joint(-.08, .26, -.36), rightFoot: joint(.04, .17, -.41) }), key(30, shallowStroke)],
    cues: [cue(4, 'left-hand-water-entry'), cue(19, 'right-hand-water-entry')],
    travel: [[0, [0, 0, 0]], [30, [0, 0, 1.52]]],
  }),
  defineClip({
    id: 'tread-water', label: 'Tread water', frames: 32, playback: 'loop',
    keys: [key(0, treadPose(0)), key(8, treadPose(1)), key(16, treadPose(0)), key(24, treadPose(-1)), key(32, treadPose(0))],
    cues: [cue(8, 'left-foot-kick'), cue(24, 'right-foot-kick')],
  }),
];

function glidePose(bank: number): Pose {
  return {
    body: joint(bank * -.45, .3, 0, .38, bank * -.62, bank),
    leftHand: joint(-.65, .43 + bank, .04, .12, -.03, -.63), rightHand: joint(.65, .43 - bank, .04, .12, .03, .63),
    leftFoot: joint(-.16, .45, -.47, .65), rightFoot: joint(.14, .53, -.48, .7),
    leftCoat: joint(0, 0, 0, -.47, .16, -.27 - bank), rightCoat: joint(0, 0, 0, -.48, -.16, .27 - bank), face: 'focused',
  };
}

function treadPose(stroke: number): Pose {
  return {
    body: joint(.04 * stroke, -.23 + .04 * Math.abs(stroke), 0, -.08, -.05 * stroke, -.07 * stroke),
    leftHand: joint(-.3, -.19 - .17 * stroke, .19 + .23 * stroke, .33 * stroke),
    rightHand: joint(.3, -.19 + .17 * stroke, .19 - .23 * stroke, -.33 * stroke),
    leftFoot: joint(-.09, .22 + .11 * stroke, -.05, .55 * stroke),
    rightFoot: joint(.09, .22 - .11 * stroke, -.05, -.55 * stroke), face: 'focused',
  };
}
