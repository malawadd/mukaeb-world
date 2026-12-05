import { Euler, Quaternion, Vector3, type Object3D } from 'three';
import { box } from '../../character/rig/geometry';
import { cue, defineClip, joint, key, type Joint, type Pose, type Species } from '../model';
import { creatureRig, prism } from '../rig';
import { radialHinge, stridePath } from './groundContact';

const enamel = '#287d7c', deep = '#1b5759', blue = '#419d9a', glass = '#68b4a2';
const leafGreen = '#90a34f', leafLight = '#aaba60', leafDark = '#536f47', honey = '#ffdc79';
const bodyY = .433, upper = .218, lower = .229;
const legs = [-1, 1].flatMap((side) => [-1, 1].map((end) => ({ side, end,
  x: .198 * side, y: -.108, z: end * .326, phase: side === end ? 0 : .5,
})));

function vein(parent: Object3D, [x, y]: readonly [number, number], [a, b]: readonly [number, number], width: number, color: string) {
  const line = box(parent, [Math.hypot(a - x, b - y), width, .007], [(a + x) / 2, (b + y) / 2, .040], color);
  line.rotation.z = Math.atan2(b - y, a - x);
}

function createRig() {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, bodyY, 0]);
  const shoulder = rig.part('shoulder', body, [0, -.003, .209]);
  const head = rig.part('head', shoulder, [0, .025, .225]);
  const back = rig.part('back', body, [0, .014, -.21]);
  prism(body, [[-.28, -.06], [-.24, .105], [-.115, .185], [.13, .193], [.246, .10], [.279, -.04], [.18, -.14], [-.18, -.14]],
    .83, enamel);
  box(body, [.34, .103, .73], [0, -.105, -.054], '#65937a');
  box(shoulder, [.393, .19, .316], [0, .105, -.102], glass);
  box(back, [.421, .139, .331], [0, .195, .074], blue);
  box(back, [.288, .095, .244], [-.028, .272, .113], '#79b9a4');
  box(back, [.324, .139, .226], [.019, .112, -.209], blue);
  for (const side of [-1, 1]) {
    for (const [index, z] of [-.28, -.06, .16].entries()) {
      const panel = box(body, [.025, .108, .116], [side * (.249 + (1 - Math.abs(index - 1)) * .018), .049 + index * .027, z], index === 1 ? glass : blue);
      panel.rotation.x = -.25;
    }
  }
  prism(head, [[-.257, -.05], [-.25, .13], [-.12, .221], [.121, .224], [.25, .137], [.264, -.046], [.164, -.077], [-.173, -.077]], .352, blue);
  box(head, [.418, .166, .286], [0, .035, .202], enamel);
  box(head, [.309, .06, .225], [0, .128, .200], '#509f94');
  box(head, [.407, .023, .027], [0, -.046, .352], deep);
  const jaw = rig.part('jaw', head, [0, -.079, -.112]);
  box(jaw, [.408, .071, .431], [0, -.005, .217], '#589a85');
  box(jaw, [.327, .019, .048], [0, .036, .435], '#bad1a0');
  for (const [index, side] of [-1, 1].entries()) {
    box(head, [.024, .151, .13], [side * .255, .083, .102], deep);
    box(head, [.017, .108, .079], [side * .271, .080, .109], honey);
    box(head, [.018, .090, .020], [side * .281, .085, .106], '#fff5b2');
    const lid = rig.part(`lid${index}`, head, [side * .282, .191, .105]);
    box(lid, [.020, .116, .102], [0, 0, 0], '#3b8c83');
    box(head, [.052, .033, .008], [side * .136, .079, .348], deep);
  }

  const tail = rig.part('tail', body, [0, .007, -.385], [.32, 0, 0]);
  box(tail, [.258, .151, .42], [0, .012, -.159], deep);
  box(tail, [.203, .129, .212], [0, .037, -.305], enamel);
  const tip = rig.part('tailTip', tail, [0, .034, -.383], [.20, -.04, 0]);
  box(tip, [.147, .125, .30], [0, 0, -.13], enamel);
  const leaf = rig.part('leaf', tip, [0, .105, -.25], [0, Math.PI / 2 + .22, -.08]);
  prism(leaf, [[-.23, -.12], [-.30, .19], [-.14, .375], [.09, .51], [.305, .542], [.298, .285], [.184, .221], [.245, .183],
    [.18, .018], [-.059, -.105]], .060, leafGreen);
  const panel = prism(leaf, [[-.228, .035], [-.241, .193], [-.086, .358], [.232, .484], [.254, .292], [.067, .225], [-.028, .11]], .009, leafLight);
  panel.position.z = .034;
  vein(leaf, [-.195, -.07], [.211, .439], .025, leafDark);
  vein(leaf, [-.106, .054], [-.221, .209], .018, leafDark);
  vein(leaf, [.01, .204], [.228, .225], .017, leafDark);
  vein(leaf, [.092, .312], [.064, .426], .017, leafDark);

  legs.forEach(({ x, y, z }, index) => {
    const hip = rig.part(`hip${index}`, body, [x, y, z]);
    const knee = rig.part(`knee${index}`, hip, [upper, 0, 0]);
    const paw = rig.part(`paw${index}`, knee, [lower, 0, 0]);
    prism(hip, [[-.043, -.05], [.024, -.066], [.206, -.043], [.238, .035], [.190, .080], [-.027, .073]], .13, blue);
    prism(knee, [[-.022, -.047], [.197, -.050], [.237, .017], [.210, .044], [.028, .061]], .105, enamel);
    box(paw, [.132, .064, .150], [.018, -.005, 0], glass);
    for (const [toe, offset] of [-.06, 0, .06].entries()) {
      box(paw, [toe === 1 ? .099 : .078, .046, .044], [toe === 1 ? .108 : .092, -.007, offset], '#4b9f94');
    }
  });
  return rig.finish();
}

type Stance = {
  up?: number; x?: number; z?: number; pitch?: number; yaw?: number; roll?: number; look?: number;
  nod?: number; stretch?: number; tail?: number; fin?: number; jaw?: number; eye?: number; curl?: number;
  stride?: number; phase?: number; lift?: number; front?: number; climb?: boolean;
};

function pose({
  up = 0, x = 0, z = 0, pitch = 0, yaw = 0, roll = 0, look = 0, nod = 0, stretch = 0, tail = 0,
  fin = 0, jaw = 0, eye = 0, curl = 0, stride = 0, phase = 0, lift = .12, front = 0, climb = false,
}: Stance = {}): Pose {
  const output: Record<string, Joint> = {
    body: joint(x, up, z, pitch, yaw, roll), shoulder: joint(0, 0, stretch * .07, nod * .21, look * .37),
    head: joint(0, 0, stretch * .18, nod, look * .63), back: joint(0, 0, 0, 0, -tail * .14),
    tail: joint(0, 0, 0, fin * .24, tail * .68), tailTip: joint(0, 0, 0, fin * .36, tail * .51),
    leaf: joint(0, 0, 0, fin * -.14, tail * .20, fin * .21),
    jaw: joint(0, 0, 0, jaw * .68), lid0: joint(0, -eye * .106), lid1: joint(0, -eye * .106),
  };
  const origin = new Vector3(x, bodyY + up, z);
  const toLocal = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll)).invert();
  const axisY = new Vector3(0, 1, 0);
  for (const [index, leg] of legs.entries()) {
    const step = stridePath(phase + leg.phase, stride, .60, stride ? lift : 0);
    const fore = leg.end === 1;
    const foot = new Vector3(leg.side * (.451 - curl * .128), .033 + step.lift + curl * .16,
      leg.end * .419 + step.travel + (fore ? front : 0));
    if (climb || curl > .1) foot.y -= bodyY;
    else foot.applyAxisAngle(axisY, yaw).sub(origin).applyQuaternion(toLocal);
    foot.sub(new Vector3(leg.x, leg.y, leg.z));
    const { tilt, facing, bend } = radialHinge(foot, upper, lower, leg.side);
    output[`hip${index}`] = joint(0, 0, 0, 0, facing, tilt);
    output[`knee${index}`] = joint(0, 0, 0, 0, 0, bend);
    output[`paw${index}`] = joint(0, 0, 0, 0, 0, -tilt - bend);
  }
  return output;
}

const still = pose(), curled = pose({ up: -.105, nod: .43, tail: -.79, fin: -.64, eye: 1 });
const basking = pose({ up: -.09, nod: -.09, tail: -.12, fin: -.24, eye: .55 });
const prone = pose({ up: .21, roll: 1.64, curl: .64, tail: .37, fin: -.20, eye: .7 });
const wallHold = pose({ up: .58, pitch: -1.38, front: .27, tail: -.14, climb: true });

function gait(id: string, label: string, frames: number, stride: number, high: number, climb = false) {
  const tick = (frame: number) => {
    const phase = frame === frames ? 0 : frame / frames;
    const sinus = Math.sin(phase * Math.PI * 2);
    return pose({ up: climb ? .58 : high * (.6 + .4 * Math.cos(phase * Math.PI * 4)),
      pitch: climb ? -1.38 : high * .25, roll: sinus * .07, look: -.06 * sinus, tail: Math.sin(phase * Math.PI * 2 - .28) * .43,
      fin: -.12 + sinus * .24, stride, phase, lift: high + .085, front: climb ? .22 : 0, climb });
  };
  return defineClip({ id, label, frames, playback: 'loop',
    keys: Array.from({ length: frames / 2 + 1 }, (_, i) => key(i * 2, tick(i * 2))),
    travel: [[0, [0, 0, 0]], [frames, climb ? [0, stride, 0] : [0, 0, stride]]],
    cues: [cue(0, 'diagonal-plant-a'), cue(frames / 2, 'diagonal-plant-b')] });
}

const clips = [
  defineClip({ id: 'idle', label: 'Idle', frames: 48, playback: 'loop',
    keys: [key(0, still), key(17, pose({ up: .022, look: .13, tail: -.16 })), key(33, pose({ eye: .88, tail: .13 })), key(48, still)] }),
  defineClip({ id: 'alert', label: 'Head lift and listen', frames: 22,
    keys: [key(0, still), key(5, pose({ up: .06, nod: -.31, stretch: .24, fin: .55 })), key(11, pose({ up: .035, look: .40, tail: -.13 })),
      key(22, still)], cues: [cue(5, 'head-raise')] }),
  defineClip({ id: 'turn', label: 'Quarter turn with tail follow', frames: 21,
    keys: [key(0, still), key(4, pose({ look: .52, tail: -.29 })), key(12, pose({ yaw: .82, look: .25, tail: -.58, stride: .32, phase: .71 })),
      key(21, pose({ yaw: Math.PI / 2, tail: .06 }))], cues: [cue(12, 'turn-plant')] }),
  defineClip({ id: 'settle', label: 'Settle to sleep', frames: 40,
    keys: [key(0, still), key(13, pose({ up: -.062, tail: .39, nod: .16 })), key(29, pose({ up: -.093, tail: -.54, eye: .62, nod: .3 })),
      key(40, curled)] }),
  defineClip({ id: 'sleep', label: 'Sleep curled', frames: 72, playback: 'loop',
    keys: [key(0, curled), key(33, pose({ up: -.089, nod: .39, tail: -.75, fin: -.55, eye: 1 })), key(72, curled)] }),
  defineClip({ id: 'wake', label: 'Wake and uncurl', frames: 37,
    keys: [key(0, curled), key(11, pose({ up: -.069, eye: .44, tail: -.61 })), key(21, pose({ up: .034, stretch: .49, nod: -.31, tail: .29, jaw: .52 })),
      key(37, still)] }),
  defineClip({ id: 'feed', label: 'Chew and swallow', frames: 31, playback: 'loop',
    keys: [key(0, pose({ nod: .21, up: -.034 })), key(7, pose({ nod: .38, stretch: .23, up: -.067, jaw: .78 })),
      key(12, pose({ nod: .38, up: -.067, jaw: .07 })), key(19, pose({ jaw: .40, nod: .16 })), key(25, pose({ nod: -.095, jaw: .01 })),
      key(31, pose({ nod: .21, up: -.034 }))], cues: [cue(12, 'bite-contact'), cue(25, 'swallow')] }),
  defineClip({ id: 'startle', label: 'Spring away', frames: 20,
    keys: [key(0, still), key(3, pose({ up: -.077, nod: -.16, tail: -.43 })), key(7, pose({ up: .20, yaw: -.42, roll: -.16, tail: .63, curl: .61 })),
      key(12, pose({ up: -.041, yaw: -.70, tail: -.52 })), key(20, pose({ yaw: -.70 }))],
    travel: [[0, [0, 0, 0]], [20, [-.4, 0, .19]]], cues: [cue(12, 'landing')] }),
  defineClip({ id: 'flinch', label: 'Glass flinch', frames: 15,
    keys: [key(0, still), key(3, pose({ up: -.043, x: -.073, nod: -.37, tail: .81, eye: .8 })), key(8, pose({ tail: -.29, look: .21 })),
      key(15, still)] }),
  defineClip({ id: 'recover', label: 'Recover low stance', frames: 22,
    keys: [key(0, pose({ up: -.051, pitch: .13, nod: .32, fin: -.44 })), key(9, pose({ up: .044, nod: -.16, tail: .23 })), key(22, still)] }),
  defineClip({ id: 'signal', label: 'Leaf-tail signal', frames: 29,
    keys: [key(0, still), key(6, pose({ look: -.26, tail: -.56, fin: .50 })), key(12, pose({ look: .16, tail: .81, fin: -.40 })),
      key(19, pose({ tail: -.48, fin: .32 })), key(29, still)], cues: [cue(12, 'leaf-flash')] }),
  gait('crawl', 'Low crawl', 30, .51, .009),
  gait('dash', 'Dart to cover', 16, .84, .041),
  gait('wall-climb', 'Wall climb', 24, .58, .014, true),
  defineClip({ id: 'ledge-grab', label: 'Catch a ledge', frames: 24, playback: 'hold',
    keys: [key(0, pose({ up: .17, pitch: -.52, curl: .33 })), key(7, pose({ up: .49, pitch: -1.08, front: .37, climb: true, stretch: .23 })),
      key(13, pose({ up: .62, pitch: -1.49, front: .29, climb: true, fin: .26 })), key(24, wallHold)], cues: [cue(7, 'forepaws-contact')] }),
  defineClip({ id: 'bask', label: 'Bask on warm stone', frames: 58, playback: 'loop',
    keys: [key(0, basking), key(21, pose({ up: -.075, nod: -.19, tail: -.078, fin: -.22, eye: .77 })),
      key(40, pose({ up: -.099, nod: -.12, tail: -.19, fin: -.19, eye: .66 })), key(58, basking)] }),
  defineClip({ id: 'insect-snap', label: 'Snap at an insect', frames: 20,
    keys: [key(0, still), key(6, pose({ z: -.062, up: -.047, tail: -.59, nod: -.18 })),
      key(9, pose({ z: .115, stretch: .95, nod: -.10, jaw: 1, fin: -.21, front: .075 })),
      key(11, pose({ z: .127, stretch: .84, nod: .13, jaw: 0, tail: .32 })), key(20, still)],
    cues: [cue(11, 'snap-contact')] }),
  defineClip({ id: 'tail-warning', label: 'Tail warning', frames: 31,
    keys: [key(0, still), key(8, pose({ up: .05, fin: 1.0, tail: -.36, look: .32 })), key(15, pose({ fin: .86, tail: .83, look: -.23, roll: .14 })),
      key(22, pose({ fin: .41, tail: -.36, eye: .35 })), key(31, still)], cues: [cue(15, 'tail-warning')] }),
  defineClip({ id: 'side-hop', label: 'Side-hop evade', frames: 17,
    keys: [key(0, still), key(4, pose({ x: .065, up: -.062, tail: .5 })), key(7, pose({ x: -.138, up: .23, roll: -.28, fin: -.39, tail: .74, curl: .45 })),
      key(11, pose({ x: -.09, up: -.088, roll: .13, tail: -.33 })), key(17, still)],
    travel: [[0, [0, 0, 0]], [17, [-.68, 0, .14]]], cues: [cue(11, 'landing')] }),
  defineClip({ id: 'shoulder-tumble', label: 'Shoulder tumble', frames: 25,
    keys: [key(0, still), key(5, pose({ up: .11, roll: .35, nod: .28, curl: .67, tail: .86 })),
      key(12, pose({ up: .33, roll: 1.20, curl: .82, tail: .73, fin: -.67 })), key(19, prone), key(25, prone)],
    travel: [[0, [0, 0, 0]], [25, [.58, 0, .21]]], cues: [cue(19, 'side-contact')] }),
  defineClip({ id: 'righting', label: 'Right and plant', frames: 27,
    keys: [key(0, prone), key(8, pose({ up: .30, roll: 1.18, curl: .56, tail: -.33, fin: .15 })),
      key(12, pose({ up: .22, roll: .58, curl: .30, tail: -.22, fin: .38 })),
      key(16, pose({ up: -.067, roll: -.11, tail: .37 })), key(27, still)], cues: [cue(16, 'paws-plant')] }),
];

export const glassLizard: Species = { id: 'glass-lizard', label: 'Glass Lizard', worldHeight: 3.65, targetY: .84, createRig, clips };
