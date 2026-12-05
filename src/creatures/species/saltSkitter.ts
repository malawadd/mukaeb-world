import { Euler, Quaternion, Vector3 } from 'three';
import { box } from '../../character/rig/geometry';
import { cue, defineClip, joint, key, type Joint, type Pose, type Species } from '../model';
import { creatureRig, prism } from '../rig';
import { radialHinge, stridePath } from './groundContact';

const clay = '#b95632', baked = '#d16f40', ochre = '#d59b66', under = '#83472d';
const salt = '#eedbc1', saltShade = '#c8ac89', ink = '#2d2826';
const bodyHeight = .48, hipY = -.14, upper = .248, lower = .316;
const legs = [-1, 1].flatMap((side) => [-1, 0, 1].map((row) => ({
  side, row, x: side * .325, z: row * .258, tripod: (row === 0) === (side > 0) ? 0 : .5,
})));

function createRig() {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, bodyHeight, 0]);
  const shell = rig.part('shell', body, [0, .10, -.05]);
  const head = rig.part('head', body, [0, -.014, .335]);
  box(body, [.64, .26, .71], [0, -.09, -.018], under);
  box(shell, [.87, .25, .80], [0, .015, 0], clay);
  box(shell, [.73, .145, .65], [0, .158, -.018], baked);
  box(shell, [.58, .12, .48], [.016, .27, -.043], clay);
  box(shell, [.38, .08, .34], [-.022, .357, -.079], baked);
  for (const [x, y, z, w, d, color] of [
    [-.133, .402, -.092, .22, .28, salt], [.024, .416, -.105, .22, .29, salt],
    [.155, .374, -.184, .145, .16, saltShade], [.235, .224, .228, .22, .16, salt],
    [.353, .154, .231, .176, .11, saltShade], [-.335, .186, .24, .103, .147, salt],
    [-.272, .247, -.226, .104, .113, saltShade], [.26, .331, -.14, .108, .136, salt],
    [.13, .304, .139, .086, .11, saltShade], [.31, .29, -.158, .076, .08, salt],
  ] as const) box(shell, [w, .043, d], [x, y, z], color);
  box(shell, [.142, .06, .014], [-.21, -.043, .407], '#e99861');
  box(shell, [.009, .068, .14], [.438, .067, -.17], '#e88c58');

  box(head, [.60, .28, .278], [0, -.018, 0], ochre);
  box(head, [.62, .123, .29], [0, .123, .011], baked);
  for (const [index, side] of [-1, 1].entries()) {
    box(head, [.062, .15, .018], [side * .146, .026, .151], ink);
    box(head, [.016, .058, .014], [side * .146 + .015, .057, .163], '#785649');
    const lid = rig.part(`lid${index}`, head, [side * .146, .151, .167]);
    box(lid, [.081, .12, .024], [0, 0, 0], ochre);
  }
  const mouth = rig.part('mouth', head, [0, -.101, .145]);
  box(mouth, [.125, .024, .028], [0, 0, 0], '#70412c');
  box(head, [.03, .022, .015], [-.22, -.062, .146], '#eab883');
  box(head, [.024, .021, .018], [.20, -.079, .146], '#ba8056');

  legs.forEach(({ x, z, row }, index) => {
    const hip = rig.part(`hip${index}`, body, [x, hipY, z]);
    const knee = rig.part(`knee${index}`, hip, [upper, 0, 0]);
    prism(hip, [[-.045, -.035], [.035, -.077], [.207, -.062], [.263, .026], [.205, .09], [.038, .069]], .145, baked);
    prism(knee, [[-.037, -.056], [.202, -.057], [.322, -.022], [.304, .04], [.12, .081], [-.042, .05]],
      row === 1 ? .145 : .119, clay);
    box(hip, [.091, .029, .099], [.165, .069, .017], row === 0 ? saltShade : salt);
    box(knee, [.126, .021, .056], [.135, .070, -.025], '#df8051');
  });
  return rig.finish();
}

type Stance = {
  x?: number; up?: number; z?: number; pitch?: number; yaw?: number; roll?: number;
  look?: number; nose?: number; shell?: number; lid?: number; bite?: number; curl?: number;
  stride?: number; phase?: number; sideStep?: boolean; frontLift?: number; reach?: number;
};

function pose({
  x = 0, up = 0, z = 0, pitch = 0, yaw = 0, roll = 0, look = 0, nose = 0, shell = 0, lid = 0, bite = 0,
  curl = 0, stride = 0, phase = 0, sideStep = false, frontLift = 0, reach = 0,
}: Stance = {}): Pose {
  const output: Record<string, Joint> = {
    body: joint(x, up, z, pitch, yaw, roll), head: joint(0, 0, nose * .13, nose * .65, look),
    shell: joint(0, shell, 0, -shell * .32), mouth: joint(0, -bite * .035, bite * .015, bite * .25),
    lid0: joint(0, -lid * .114), lid1: joint(0, -lid * .114),
  };
  const origin = new Vector3(x, bodyHeight + up, z);
  const undoBody = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll)).invert();
  const vertical = new Vector3(0, 1, 0);
  for (const [index, leg] of legs.entries()) {
    const { travel, lift } = stridePath(phase + leg.tripod, stride, .55, Math.abs(stride) * .24);
    const front = leg.row === 1;
    const foot = new Vector3(leg.side * (.72 - .24 * curl) + (sideStep ? travel : 0),
      .047 + lift + curl * .17 + (front ? frontLift : 0),
      leg.row * (.36 - curl * .11) + (sideStep ? 0 : travel) + (front ? reach : 0));
    if (curl > .1) foot.y -= bodyHeight;
    else foot.applyAxisAngle(vertical, yaw).sub(origin).applyQuaternion(undoBody);
    foot.sub(new Vector3(leg.x, hipY, leg.z));
    const { bend, tilt, facing } = radialHinge(foot, upper, lower, leg.side);
    output[`hip${index}`] = joint(0, 0, 0, 0, facing, tilt);
    output[`knee${index}`] = joint(0, 0, 0, 0, 0, bend);
  }
  return output;
}

const still = pose(), sleepy = pose({ up: -.10, nose: -.12, lid: 1, shell: -.022 });
const tucked = pose({ up: -.025, nose: -.34, shell: -.045, lid: 1, curl: .82 });
const braced = pose({ up: -.04, z: -.06, pitch: -.09, frontLift: .14, reach: .045, shell: .03 });
const onSide = pose({ up: .25, roll: 1.54, nose: -.27, lid: .7, curl: .87 });

function scuttle(id: string, label: string, frames: number, stride: number, sideStep = false) {
  const keys = Array.from({ length: frames / 2 + 1 }, (_, index) => {
    const phase = index * 2 / frames;
    const swing = Math.sin(phase * Math.PI * 2);
    const up = Math.sin(phase * Math.PI * 4) * .019;
    const frame = index * 2;
    return key(frame, pose({ stride, phase: frame === frames ? 0 : phase, sideStep, up: frame === frames ? 0 : up,
      roll: frame === frames ? 0 : swing * .045, look: sideStep ? stride * .17 : 0 }));
  });
  return defineClip({ id, label, frames, playback: 'loop', keys,
    travel: [[0, [0, 0, 0]], [frames, [sideStep ? stride : 0, 0, sideStep ? 0 : stride]]],
    cues: [cue(0, 'first-tripod-plant'), cue(frames / 2, 'second-tripod-plant')] });
}

const clips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 44, playback: 'loop',
    keys: [key(0, still), key(15, pose({ up: .021, look: .10 })), key(29, pose({ look: -.09, lid: .72 })), key(44, still)] }),
  defineClip({ id: 'alert', label: 'Alert', frames: 22,
    keys: [key(0, still), key(4, pose({ up: .092, z: -.04, pitch: -.15, shell: .032 })), key(11, pose({ look: .19, up: .034 })), key(22, still)],
    cues: [cue(4, 'head-raise')] }),
  defineClip({ id: 'turn', label: 'Quarter turn', frames: 20,
    keys: [key(0, still), key(4, pose({ look: .39, frontLift: .04 })), key(11, pose({ yaw: .66, roll: .08, stride: .25, phase: .67 })),
      key(20, pose({ yaw: Math.PI / 2 }))], cues: [cue(11, 'pivot-plant')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 36,
    keys: [key(0, still), key(10, pose({ up: -.04, look: -.14, nose: .16, lid: .14 })), key(25, pose({ up: -.11, lid: .67 })), key(36, sleepy)] }),
  defineClip({ id: 'sleep', label: 'Sleep', frames: 60, playback: 'loop',
    keys: [key(0, sleepy), key(27, pose({ up: -.086, nose: -.10, lid: 1, shell: -.013 })), key(60, sleepy)] }),
  defineClip({ id: 'wake', label: 'Wake and stretch', frames: 38,
    keys: [key(0, sleepy), key(11, pose({ up: -.074, lid: .48, frontLift: .04 })), key(21, pose({ up: .045, nose: -.36, reach: .12, bite: .91 })), key(38, still)] }),
  defineClip({ id: 'feed', label: 'Feed on salt pan', frames: 30, playback: 'loop',
    keys: [key(0, pose({ up: -.04, nose: .32 })), key(8, pose({ up: -.065, nose: .70, bite: .91, reach: .047 })),
      key(11, pose({ up: -.071, nose: .71, bite: .30 })), key(21, pose({ up: -.034, nose: .26, bite: .46 })), key(30, pose({ up: -.04, nose: .32 }))],
    cues: [cue(11, 'bite-contact')] }),
  defineClip({ id: 'startle', label: 'Startle jump', frames: 18,
    keys: [key(0, still), key(3, pose({ up: -.045, pitch: .11 })), key(7, pose({ up: .19, pitch: -.12, nose: -.26, curl: .36, shell: .05 })),
      key(12, pose({ up: -.065, shell: -.037 })), key(18, still)], cues: [cue(12, 'landing')] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 15,
    keys: [key(0, still), key(4, pose({ x: -.10, z: -.08, up: -.025, roll: -.16, pitch: -.11, lid: .45 })), key(15, still)] }),
  defineClip({ id: 'recover', label: 'Recover footing', frames: 23,
    keys: [key(0, braced), key(7, pose({ roll: .09, pitch: .12, stride: .21, phase: .78 })), key(17, pose({ up: -.016, look: -.16 })), key(23, still)],
    cues: [cue(7, 'tripod-plant')] }),
  defineClip({ id: 'signal', label: 'Shell tap', frames: 24,
    keys: [key(0, still), key(6, pose({ up: .05, shell: .059, frontLift: .145, roll: -.075 })),
      key(9, pose({ up: -.05, shell: -.067, nose: .26 })), key(14, pose({ up: .03, shell: .032, frontLift: .10, roll: .05 })), key(24, still)],
    cues: [cue(9, 'shell-tap')] }),
  scuttle('scuttle', 'Scuttle forward', 24, .55),
  scuttle('scuttle-left', 'Scuttle left', 24, -.56, true),
  scuttle('scuttle-right', 'Scuttle right', 24, .56, true),
  scuttle('scatter', 'Scatter', 16, .83),
  defineClip({ id: 'forage-rake', label: 'Forage rake', frames: 32, playback: 'loop',
    keys: [key(0, still), key(7, pose({ frontLift: .12, reach: .155, nose: .41 })), key(13, pose({ reach: .155, up: -.063, nose: .34 })),
      key(20, pose({ up: -.042, z: .085, reach: -.081, nose: .51 })), key(32, still)], cues: [cue(13, 'claws-contact'), cue(20, 'forage-pull')] }),
  defineClip({ id: 'warning-snap', label: 'Warning snap', frames: 19,
    keys: [key(0, still), key(5, braced), key(9, pose({ z: .07, pitch: .16, bite: .62, frontLift: .065, reach: .16 })),
      key(12, pose({ z: .02, pitch: .06, reach: .04 })), key(19, still)], cues: [cue(9, 'warning-snap')] }),
  defineClip({ id: 'shell-tuck', label: 'Shell tuck', frames: 20, playback: 'hold',
    keys: [key(0, braced), key(9, pose({ up: .075, shell: .025, curl: .45, lid: .48 })), key(20, tucked)] }),
  defineClip({ id: 'tumble', label: 'Side tumble', frames: 24,
    keys: [key(0, tucked), key(5, pose({ up: .24, roll: .56, lid: 1, curl: .86 })), key(12, onSide),
      key(17, pose({ up: .26, roll: 2.50, nose: -.34, lid: 1, curl: .9 })), key(24, onSide)],
    travel: [[0, [0, 0, 0]], [24, [.67, 0, .13]]], cues: [cue(12, 'shell-side-contact')] }),
  defineClip({ id: 'righting', label: 'Right itself', frames: 26,
    keys: [key(0, onSide), key(6, pose({ up: .21, roll: 1.73, curl: .67, frontLift: .10 })), key(12, pose({ up: .27, roll: .72, curl: .52 })),
      key(18, pose({ up: -.093, roll: -.078, shell: -.02 })), key(26, still)], cues: [cue(18, 'claws-plant')] }),
];

export const saltSkitter: Species = { id: 'salt-skitter', label: 'Salt Skitter', worldHeight: 3.25, targetY: .86, createRig, clips };
