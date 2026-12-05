import { Euler, Quaternion, Vector3, type Object3D } from 'three';
import { box } from '../../character/rig/geometry';
import { cue, defineClip, joint, key, type Joint, type Pose, type Species } from '../model';
import { creatureRig, prism } from '../rig';
import { stridePath } from './groundContact';

const sandstone = '#d4a873', cream = '#f0d4a5', sand = '#bd8958', honey = '#e6ba80';
const ember = '#aa5f3e', clay = '#ce8656', rim = '#edb781', ink = '#4a3328';
const bodyY = .60;
const paws = [-1, 1].flatMap((side) => [-1, 1].map((end) => ({
  side, end, x: side * (end > 0 ? .164 : .251), y: end > 0 ? -.084 : -.135,
  z: end > 0 ? .330 : -.313, upper: end > 0 ? .28 : .304, lower: end > 0 ? .283 : .324,
})));

function whorl(parent: Object3D) {
  const edges = [[-.092, -.093], [-.134, .044], [-.068, .124], [.082, .129], [.133, -.049], [.058, -.10],
    [-.031, -.069], [-.047, .013], [.002, .056], [.062, .011], [.029, -.024]] as const;
  for (const [i, [x, y]] of edges.slice(0, -1).entries()) {
    const [a, b] = edges[i + 1];
    const mark = box(parent, [Math.hypot(a - x, b - y), .021, .01], [(a + x) / 2, (b + y) / 2, .037], ember);
    mark.rotation.z = Math.atan2(b - y, a - x);
  }
}

function createRig() {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, bodyY, 0]);
  const chest = rig.part('chest', body, [0, .078, .265]);
  const neck = rig.part('neck', chest, [0, .098, .054]);
  const head = rig.part('head', neck, [0, .085, .151]);
  const rear = rig.part('rear', body, [0, .020, -.226]);
  const tail = rig.part('tail', rear, [0, .09, -.385]);
  prism(body, [[-.30, -.153], [-.26, .144], [-.126, .256], [.16, .255], [.267, .153], [.302, -.16], [.196, -.248], [-.188, -.248]], .77, sand);
  box(chest, [.418, .433, .393], [0, -.058, -.028], sandstone);
  box(chest, [.296, .283, .050], [0, -.115, .175], cream);
  box(neck, [.355, .283, .340], [0, .005, .017], honey);
  box(rear, [.532, .187, .442], [0, .199, -.092], sandstone);
  box(rear, [.409, .10, .30], [0, .31, -.088], honey);
  box(tail, [.273, .254, .273], [0, .048, -.042], sandstone);
  box(tail, [.22, .112, .21], [0, .154, -.074], cream);
  prism(head, [[-.269, -.096], [-.257, .136], [-.14, .199], [.168, .20], [.266, .127], [.271, -.085], [.208, -.155], [-.215, -.154]], .397, sandstone);
  box(head, [.496, .238, .202], [0, -.041, .172], cream);
  box(head, [.311, .082, .147], [0, .128, .083], honey);
  const nose = rig.part('nose', head, [0, -.067, .278]);
  box(nose, [.063, .044, .022], [0, 0, 0], '#835749');
  const jaw = rig.part('jaw', head, [0, -.14, .063]);
  box(jaw, [.230, .062, .215], [0, -.001, .110], '#e8c392');

  for (const [index, side] of [-1, 1].entries()) {
    const eye = rig.part(`eye${index}`, head, [side * .179, .064, .271], [0, side * .32, 0]);
    box(eye, [.060, .131, .023], [0, 0, 0], ink);
    box(eye, [.019, .057, .012], [side * .012, .027, .016], '#ffe9bf');
    const lid = rig.part(`lid${index}`, eye, [0, .111, .022]);
    box(lid, [.079, .114, .018], [0, 0, 0], cream);
    const ear = rig.part(`ear${index}`, head, [side * .145, .163, -.079], [-.10, side * .19, -side * .255]);
    prism(ear, [[-.084, -.032], [-.14, .261], [-.176, .600], [-.112, .737], [.093, .915], [.159, .672],
      [.158, .334], [.094, .037]], .109, rim);
    const inner = prism(ear, [[-.053, .079], [-.102, .282], [-.128, .591], [-.079, .694], [.072, .816], [.107, .662],
      [.107, .338], [.061, .101]], .030, ember);
    inner.position.z = .056;
    const gloss = prism(ear, [[-.061, .173], [-.091, .48], [-.07, .562], [.048, .612], [.086, .475], [.074, .252], [.043, .159]], .012, clay);
    gloss.position.z = .076;
    for (const [offset, height] of [[-.136, .36], [.103, .69]] as const) {
      box(ear, [.048, .063, .037], [offset, height, .065], cream);
    }

    const haunch = rig.part(`haunch${index}`, rear, [side * .271, -.050, -.132], [0, side * Math.PI / 2, 0]);
    prism(haunch, [[-.291, -.118], [-.236, .185], [-.053, .285], [.185, .22], [.287, .025], [.244, -.234],
      [.013, -.286], [-.174, -.234]], .168, sandstone);
    const tile = rig.part(`motif${index}`, haunch, [0, 0, .072]);
    prism(tile, [[-.212, -.14], [-.183, .125], [-.024, .196], [.156, .158], [.215, -.012], [.163, -.163],
      [-.036, -.206]], .061, honey);
    whorl(tile);
  }
  paws.forEach(({ x, y, z, end, upper, lower }, index) => {
    const hip = rig.part(`hip${index}`, body, [x, y, z]);
    const knee = rig.part(`knee${index}`, hip, [0, -upper, 0]);
    const pad = rig.part(`pad${index}`, knee, [0, -lower, 0]);
    box(hip, [end > 0 ? .15 : .25, upper + .084, end > 0 ? .197 : .288], [0, -upper * .40, .023], sandstone);
    box(knee, [end > 0 ? .125 : .182, lower + .038, .16], [0, -lower * .44, .004], sand);
    prism(pad, [[-.111, -.051], [-.108, .023], [-.067, .054], [.071, .054], [.109, .024], [.111, -.051]], end > 0 ? .235 : .33, cream);
    for (const toe of [-1, 0, 1]) box(pad, [.014, .024, .045], [toe * .055, -.022, end > 0 ? .117 : .165], sand);
  });
  return rig.finish();
}

type Stance = {
  up?: number; x?: number; z?: number; pitch?: number; yaw?: number; roll?: number;
  nose?: number; look?: number; ear?: number; earLeft?: number; earRight?: number; fold?: number; eyes?: number;
  tail?: number; bite?: number; sniff?: number; fore?: number; hind?: number; foreLift?: number; hindLift?: number;
  stride?: number; phase?: number; air?: boolean; groom?: number; thump?: number;
};

function pose({
  up = 0, x = 0, z = 0, pitch = 0, yaw = 0, roll = 0, nose = 0, look = 0, ear = 0, earLeft = 0, earRight = 0,
  fold = 0, eyes = 0, tail = 0, bite = 0, sniff = 0, fore = 0, hind = 0, foreLift = 0, hindLift = 0,
  stride = 0, phase = 0, air = false, groom = 0, thump = 0,
}: Stance = {}): Pose {
  const output: Record<string, Joint> = {
    body: joint(x, up, z, pitch, yaw, roll), chest: joint(0, 0, 0, nose * .22),
    neck: joint(0, 0, 0, nose * .39, look * .42),
    head: joint(0, 0, sniff * .018, nose * .65, look * .58),
    rear: joint(0, 0, 0, pitch * .22), tail: joint(0, 0, 0, tail * .66, look * -.14),
    nose: joint(0, sniff * .015, sniff * .019, sniff * .23), jaw: joint(0, -bite * .016, 0, bite * .40),
    ear0: joint(0, 0, 0, -fold * 1.12 + ear + earLeft, look * .24, fold * .14 + earLeft * .18),
    ear1: joint(0, 0, 0, -fold * 1.08 + ear + earRight, look * .19, -fold * .20 - earRight * .16),
    lid0: joint(0, -eyes * .116), lid1: joint(0, -eyes * .116),
    haunch0: joint(0, 0, 0, hind * -.13), haunch1: joint(0, 0, 0, hind * -.13),
  };
  const origin = new Vector3(x, bodyY + up, z);
  const rotation = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll)).invert();
  const axisY = new Vector3(0, 1, 0);
  for (const [index, paw] of paws.entries()) {
    const front = paw.end > 0;
    const step = stridePath(phase + (paw.side === paw.end ? 0 : .5), stride, .61, stride ? .09 : 0);
    const raised = front ? foreLift + (paw.side < 0 ? groom : 0) : hindLift + (paw.side > 0 ? thump : 0);
    const foot = new Vector3(paw.x, .051 + step.lift + raised, paw.z + (front ? .129 + fore : -.055 + hind) + step.travel);
    if (air) foot.y -= bodyY;
    else foot.applyAxisAngle(axisY, yaw).sub(origin).applyQuaternion(rotation);
    foot.sub(new Vector3(paw.x, paw.y, paw.z));
    const reach = Math.max(.025, Math.min(paw.upper + paw.lower - .004, Math.hypot(foot.y, foot.z)));
    const bend = (front ? -1 : 1) * Math.acos((reach ** 2 - paw.upper ** 2 - paw.lower ** 2) / (2 * paw.upper * paw.lower));
    const tilt = Math.atan2(foot.z, -foot.y) - Math.atan2(paw.lower * Math.sin(bend), paw.upper + paw.lower * Math.cos(bend));
    output[`hip${index}`] = joint(0, 0, 0, -tilt, 0, foot.x * (front ? 1.4 : 1.05));
    output[`knee${index}`] = joint(0, 0, 0, -bend);
    output[`pad${index}`] = joint(0, 0, 0, tilt + bend - (air ? .21 : pitch));
  }
  return output;
}

const still = pose(), sleeping = pose({ up: -.181, nose: .25, fold: .93, eyes: 1, hind: .19, fore: -.11 });
const tucked = pose({ up: -.16, nose: .49, fold: .68, fore: -.13, hind: .23, tail: -.65 });
const landing = pose({ up: -.108, pitch: .18, fore: .17, hind: -.10, ear: .27, tail: .20 });

function bounces(id: string, label: string, frames: number, energy: number) {
  const gather = Math.round(frames * .20), launch = Math.round(frames * .38);
  const flight = Math.round(frames * .57), reach = Math.round(frames * .78);
  return defineClip({ id, label, frames, playback: 'loop',
    keys: [key(0, landing), key(gather, pose({ up: -.065, pitch: -.074, fore: -.11, hind: .14, fold: .25 })),
      key(launch, pose({ up: .155 * energy, pitch: -.30, fore: .13, hind: -.19, foreLift: .26, hindLift: .065, ear: -.24, tail: .18 })),
      key(flight, pose({ up: .32 * energy, pitch: -.08, fore: .115, hind: .35, foreLift: .26, hindLift: .30, fold: .31, tail: -.22, air: true })),
      key(reach, pose({ up: .17 * energy, pitch: .22, fore: .24, hind: -.05, foreLift: .095, hindLift: .12, ear: .25, tail: .34 })),
      key(frames, landing)],
    travel: [[0, [0, 0, 0]], [frames, [0, 0, energy * .98]]], cues: [cue(0, 'forepaws-plant'), cue(launch, 'hind-leg-push-off')] });
}

const clips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 54, playback: 'loop',
    keys: [key(0, still), key(16, pose({ sniff: .67, earLeft: -.13, earRight: .04, up: .021 })), key(32, pose({ earLeft: .05, earRight: -.12, eyes: .8 })),
      key(54, still)] }),
  defineClip({ id: 'alert', label: 'Ears up', frames: 20,
    keys: [key(0, still), key(5, pose({ up: .05, nose: -.10, earLeft: .18, earRight: -.11, look: -.23 })),
      key(11, pose({ earLeft: -.19, earRight: .23, look: .15 })), key(20, still)], cues: [cue(5, 'ears-perk')] }),
  defineClip({ id: 'turn', label: 'Hop and turn', frames: 20,
    keys: [key(0, still), key(5, pose({ nose: -.08, look: .33, up: -.075, earLeft: -.15 })),
      key(10, pose({ up: .255, yaw: .92, roll: -.10, foreLift: .19, hindLift: .14, air: true })),
      key(15, pose({ up: -.075, yaw: Math.PI / 2, nose: .15 })), key(20, pose({ yaw: Math.PI / 2 }))],
    cues: [cue(15, 'front-paws-contact')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 44,
    keys: [key(0, still), key(16, pose({ up: -.092, nose: .19, fold: .3, hind: .12, fore: -.05 })),
      key(31, pose({ up: -.167, nose: .28, fold: .81, eyes: .67, hind: .18, fore: -.11 })), key(44, sleeping)] }),
  defineClip({ id: 'sleep', label: 'Sleep curled', frames: 72, playback: 'loop',
    keys: [key(0, sleeping), key(36, pose({ up: -.165, nose: .241, fold: .91, eyes: 1, hind: .19, fore: -.11 })), key(72, sleeping)] }),
  defineClip({ id: 'wake', label: 'Wake and stretch', frames: 37,
    keys: [key(0, sleeping), key(14, pose({ up: -.111, fold: .61, eyes: .47, earLeft: .11 })),
      key(22, pose({ z: .06, nose: -.15, fore: .23, hind: -.09, bite: .84, fold: .20 })), key(37, still)] }),
  defineClip({ id: 'feed', label: 'Nibble scrub', frames: 32, playback: 'loop',
    keys: [key(0, pose({ nose: .55, up: -.075, earLeft: -.19, fore: .08 })), key(7, pose({ up: -.097, nose: .68, bite: .72, fold: .28 })),
      key(11, pose({ up: -.097, nose: .68, bite: .21, fold: .25 })), key(19, pose({ up: -.06, nose: .43, bite: .54, earRight: -.22 })),
      key(26, pose({ up: -.079, nose: .53, bite: .20 })), key(32, pose({ nose: .55, up: -.075, earLeft: -.19, fore: .08 }))],
    cues: [cue(11, 'nibble-contact'), cue(26, 'chew')] }),
  defineClip({ id: 'startle', label: 'Startled spring', frames: 19,
    keys: [key(0, still), key(3, pose({ up: -.085, fold: .25, sniff: .4 })), key(8, pose({ up: .28, pitch: -.24, air: true, foreLift: .20, hindLift: .17,
      earLeft: .24, earRight: -.18 })), key(13, landing), key(19, still)], cues: [cue(13, 'forepaws-plant')] }),
  defineClip({ id: 'flinch', label: 'Flinch', frames: 16,
    keys: [key(0, still), key(4, pose({ up: -.13, x: -.082, roll: -.18, nose: -.28, fold: .84, eyes: .94 })),
      key(11, pose({ nose: .11, earLeft: .27, earRight: .13 })), key(16, still)] }),
  defineClip({ id: 'recover', label: 'Regain footing', frames: 24,
    keys: [key(0, landing), key(10, pose({ up: -.045, nose: -.14, fore: .07, earLeft: -.12 })), key(24, still)] }),
  defineClip({ id: 'signal', label: 'Ear signal', frames: 26,
    keys: [key(0, still), key(5, pose({ look: -.29, earLeft: .34, earRight: -.14 })),
      key(11, pose({ look: -.18, earLeft: -.39, earRight: .18, sniff: .5 })), key(18, pose({ earLeft: .13, earRight: -.25 })),
      key(26, still)], cues: [cue(11, 'ear-flick')] }),
  defineClip({ id: 'walk', label: 'Walk', frames: 30, playback: 'loop',
    keys: Array.from({ length: 16 }, (_, i) => {
      const phase = i === 15 ? 0 : i / 15;
      const sway = Math.sin(phase * 2 * Math.PI);
      return key(i * 2, pose({ stride: .57, phase, up: .015 * sway, roll: .042 * sway, earLeft: -.10 * sway, earRight: .11 * sway }));
    }), travel: [[0, [0, 0, 0]], [30, [0, 0, .57]]], cues: [cue(0, 'first-paws-plant'), cue(15, 'second-paws-plant')] }),
  bounces('bound', 'Bound', 22, 1),
  bounces('sprint', 'Sprint bounds', 16, 1.53),
  defineClip({ id: 'brake', label: 'Brake from a bound', frames: 20,
    keys: [key(0, landing), key(6, pose({ up: -.156, z: .137, pitch: .32, fore: .255, hind: .08, fold: .28, tail: -.41 })),
      key(12, pose({ up: -.055, nose: -.12, ear: .26 })), key(20, still)],
    travel: [[0, [0, 0, 0]], [20, [0, 0, .38]]], cues: [cue(6, 'braking-plant')] }),
  defineClip({ id: 'hop-landing', label: 'Hop landing', frames: 18,
    keys: [key(0, pose({ up: .33, pitch: .13, air: true, foreLift: .08, hindLift: .17, tail: .44 })),
      key(7, landing), key(13, pose({ up: -.028, pitch: -.09, ear: -.19 })), key(18, still)], cues: [cue(7, 'forepaws-plant')] }),
  defineClip({ id: 'sniff', label: 'Sniff', frames: 27,
    keys: [key(0, still), key(5, pose({ nose: -.28, sniff: .72, look: .17 })), key(9, pose({ nose: -.27, sniff: .17, earLeft: -.18, look: .21 })),
      key(13, pose({ nose: -.23, sniff: 1, look: -.18 })), key(18, pose({ nose: .12, sniff: .64, earRight: -.22 })), key(27, still)] }),
  defineClip({ id: 'hind-foot-thump', label: 'Hind-foot warning thump', frames: 26,
    keys: [key(0, still), key(6, pose({ roll: -.09, thump: .17, nose: -.14, earLeft: .12 })),
      key(10, pose({ up: -.074, thump: 0, pitch: .13, fold: .16 })), key(16, pose({ thump: .10, up: .023, roll: -.071 })),
      key(20, pose({ thump: 0, up: -.039, nose: .13 })), key(26, still)], cues: [cue(10, 'hind-foot-contact'), cue(20, 'second-thump')] }),
  defineClip({ id: 'zigzag-dodge', label: 'Zigzag evade', frames: 28,
    keys: [key(0, still), key(5, pose({ x: -.075, up: -.104, yaw: -.20, roll: .16, fold: .39 })),
      key(10, pose({ up: .30, x: .18, yaw: .52, roll: -.24, air: true, foreLift: .13, hindLift: .19 })),
      key(15, pose({ up: -.10, x: .07, yaw: .28, roll: .15, fore: .15 })),
      key(21, pose({ up: .20, x: -.17, yaw: -.46, roll: .22, air: true, foreLift: .19, hindLift: .16 })), key(28, still)],
    travel: [[0, [0, 0, 0]], [15, [.44, 0, .58]], [28, [.12, 0, 1.2]]], cues: [cue(15, 'direction-change-plant'), cue(28, 'second-plant')] }),
  defineClip({ id: 'groom', label: 'Wash face', frames: 46,
    keys: [key(0, still), key(13, pose({ nose: .37, up: -.069, groom: .32, fore: .14, fold: .15 })),
      key(20, pose({ groom: .34, fore: .23, nose: .62, eyes: .67, up: -.10 })), key(28, pose({ groom: .22, fore: .12, nose: .44, eyes: .37 })),
      key(34, pose({ groom: .31, fore: .15, nose: .59, eyes: .76 })), key(46, still)], cues: [cue(20, 'forepaw-groom-contact')] }),
  defineClip({ id: 'tuck', label: 'Tuck to hide', frames: 25, playback: 'hold',
    keys: [key(0, still), key(9, pose({ up: -.07, nose: .30, fold: .45, fore: -.07, hind: .18 })), key(25, tucked)] }),
];

export const duneHare: Species = { id: 'dune-hare', label: 'Dune Hare', worldHeight: 4.25, targetY: 1.20, createRig, clips };
