import { cue, defineClip, joint, key, type Pose, type Vec3 } from './model';

const TAU = Math.PI * 2;

type Gait = {
  stance: number;
  stride: number;
  lift: number;
  lean: number;
  bounce: number;
  swing: number;
  spread: number;
  direction: Vec3;
};

const walk: Gait = {
  stance: .58, stride: .45, lift: .28, lean: .055, bounce: .09,
  swing: .33, spread: .03, direction: [0, 0, 1],
};

const run: Gait = {
  stance: .43, stride: .65, lift: .63, lean: .24, bounce: .17,
  swing: .53, spread: .08, direction: [0, 0, 1],
};

const sprint: Gait = {
  stance: .36, stride: .87, lift: .8, lean: .34, bounce: .24,
  swing: .68, spread: .11, direction: [0, 0, 1],
};

const strafe: Gait = {
  stance: .61, stride: .25, lift: .23, lean: .045, bounce: .05,
  swing: .12, spread: .15, direction: [-1, 0, 0],
};

const gaitDistance = (gait: Gait) => 2 * gait.stride / gait.stance;
export const walkDistance = gaitDistance(walk);

function track(gait: Gait, phase: number) {
  const t = (phase + 1) % 1;
  if (t <= gait.stance) return { travel: gait.stride * (1 - 2 * t / gait.stance), lift: 0, pitch: 0 };
  const swing = (t - gait.stance) / (1 - gait.stance);
  const lift = Math.sin(Math.PI * swing);
  const retrace = swing * swing * (3 - 2 * swing);
  return { travel: gait.stride * (2 * retrace - 1), lift: gait.lift * lift, pitch: .85 * lift * (1 - 2 * swing) };
}

function gaitPose(gait: Gait, phase: number): Pose {
  if (phase === 1) phase = 0;
  const [x, , z] = gait.direction;
  const side = x > 0 ? -1 : 1;
  const left = track(gait, phase + (side < 0 ? .5 : 0));
  const right = track(gait, phase + (side < 0 ? 0 : .5));
  const weight = Math.cos(phase * TAU) * side;
  const swing = Math.cos(phase * TAU - .3) * side;
  const down = (1 - Math.cos(phase * TAU * 2 - .62)) * .5;
  const coat = down * .12;
  return {
    body: joint(-weight * .065 + x * .075, gait.bounce * (down - .26), 0, gait.lean + .045 * down, -.065 * weight, .12 * weight - .12 * x),
    leftFoot: joint(x * left.travel - gait.spread, left.lift, z * left.travel + Math.abs(x) * .21, left.pitch),
    rightFoot: joint(x * right.travel + gait.spread, right.lift, z * right.travel - Math.abs(x) * .2, right.pitch),
    leftHand: joint(-.12 - weight * .07, .04 - swing * .18, -swing * gait.swing + .12, .45 * swing, 0, -.23 + weight * .12),
    rightHand: joint(.12 - weight * .07, .04 + swing * .18, swing * gait.swing + .12, -.45 * swing, 0, .23 + weight * .12),
    leftCoat: joint(0, 0, 0, -gait.lean * 1.45 - coat, .06 * swing, -.04 - .13 * weight),
    rightCoat: joint(0, 0, 0, -gait.lean * 1.45 - coat, .06 * swing, .04 - .13 * weight),
    face: gait === sprint ? (left.lift && right.lift ? 'happy' : 'focused') : 'neutral',
  };
}

export const walkPose = (phase: number) => gaitPose(walk, phase);

function footwork(id: string, label: string, frames: number, gait: Gait) {
  const [x, , z] = gait.direction;
  const distance = gaitDistance(gait);
  const first = x > 0 ? 'right' : 'left';
  const second = x > 0 ? 'left' : 'right';
  return defineClip({
    id, label, frames, playback: 'loop',
    keys: Array.from({ length: frames + 1 }, (_, frame) => key(frame, gaitPose(gait, frame / frames))),
    cues: [cue(0, `${first}-foot-plant`), cue(frames / 2, `${second}-foot-plant`)],
    travel: [[0, [0, 0, 0]], [frames, [x * distance, 0, z * distance]]],
  });
}

export const groundClips = [
  defineClip({
    id: 'idle', label: 'Idle', frames: 64, playback: 'loop',
    keys: [
      key(0, {}), key(14, { body: joint(0, .06, 0, -.025), leftHand: joint(-.04, .06), rightHand: joint(.03, .05) }),
      key(28, { body: joint(-.028, 0, 0, 0, -.05, .035), rightHand: joint(.07, 0, 0, 0, 0, .12) }),
      key(31, { body: joint(-.028, 0, 0, 0, -.05, .035), face: 'blink' }),
      key(34, { body: joint(-.028, 0, 0, 0, -.05, .035) }),
      key(49, { body: joint(.028, .045, 0, .028, .04, -.025), leftHand: joint(-.05, .045) }), key(64, {}),
    ],
  }),
  defineClip({
    id: 'walk-start', label: 'Walk start', frames: 14,
    keys: [key(0, {}), key(4, { body: joint(.14, -.1, -.08, -.08, .04, -.14), rightFoot: joint(.12), leftHand: joint(-.1, .08, -.16) }),
      key(9, { body: joint(.07, .075, .04, .14, .03, -.08), leftFoot: joint(-.09, .24, .28, -.24), rightFoot: joint(.03, 0, -.16), rightHand: joint(.13, .13, .32) }),
      key(14, walkPose(0))],
    cues: [cue(4, 'right-foot-brace'), cue(14, 'left-foot-plant')],
    travel: [[0, [0, 0, 0]], [4, [0, 0, 0]], [14, [0, 0, .41]]],
  }),
  footwork('walk', 'Walk', 24, walk),
  footwork('run', 'Run', 20, run),
  footwork('sprint', 'Sprint', 16, sprint),
  defineClip({
    id: 'brake', label: 'Brake', frames: 17,
    keys: [key(0, gaitPose(run, 0)),
      key(5, { body: joint(0, -.18, .14, -.37, 0, -.12), leftFoot: joint(-.05, 0, .77), rightFoot: joint(.16, .09, -.29), leftHand: joint(-.39, .15, .26), rightHand: joint(.36, .26, .1), face: 'effort' }),
      key(9, { body: joint(0, -.095, .06, -.21), leftFoot: joint(-.04, 0, .36), rightFoot: joint(.09, .1, -.1), leftCoat: joint(0, 0, 0, .39), rightCoat: joint(0, 0, 0, .34) }),
      key(17, {})],
    cues: [cue(5, 'left-foot-skid'), cue(15, 'right-foot-settle')],
    travel: [[0, [0, 0, 0]], [5, [0, 0, .47]], [17, [0, 0, .68]]],
  }),
  defineClip({
    id: 'pivot', label: 'Quarter-turn pivot', frames: 14,
    keys: [key(0, {}),
      key(4, { body: joint(-.14, -.09, 0, .04, -.32, .15), leftFoot: joint(-.08), rightFoot: joint(.14, .12, -.13), rightHand: joint(.25, .12, -.22) }),
      key(9, { turn: 1.07, body: joint(-.08, .07, .01, .08, -.12, -.09), leftFoot: joint(-.08, 0, 0, 0, -.43), rightFoot: joint(.12, .23, -.31), leftHand: joint(-.14, .02, .13), rightHand: joint(.05, .07, -.19) }),
      key(14, { turn: Math.PI / 2 })],
    cues: [cue(4, 'pivot-plant'), cue(14, 'turn-complete')],
  }),
  footwork('strafe-left', 'Strafe left', 24, strafe),
  footwork('strafe-right', 'Strafe right', 24, { ...strafe, direction: [1, 0, 0] }),
  footwork('backpedal', 'Backpedal', 24, { ...walk, direction: [0, 0, -1], stride: .31, lean: -.11, swing: .14 }),
];
