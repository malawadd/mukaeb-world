import { box } from '../../character/rig/geometry';
import type { Species } from '../model';
import { creatureRig, prism } from '../rig';
import { ridgeKiteClips } from './ridgeKiteMotion';
import { wingPlate, wingStripe } from './wingPlates';

const palette = {
  cream: '#e8cbaa', pale: '#f4dcba', ivory: '#fff0d0', salt: '#d2af8a', shade: '#ae886d',
  indigo: '#30466f', shadow: '#203352', navy: '#405d85', beak: '#ac6840', amber: '#d69a5d',
  pupil: '#244641', teal: '#79aea6',
};

function wing(parent: Parameters<typeof wingPlate>[0], side: number) {
  wingPlate(parent, side, [[0, .21], [.50, .19], [.88, .36], [1.10, .28], [1.02, -.15],
    [.79, -.27], [.78, -.345], [.55, -.345], [.52, -.436], [.26, -.45], [.13, -.36]], 0, .092, palette.salt);
  wingStripe(parent, side, [[.03, .19], [.49, .234], [.84, .331], [1.074, .261], [.976, -.14],
    [.66, -.25], [.58, -.31], [.37, -.402], [.16, -.354]], palette.cream, .052);
  wingStripe(parent, side, [[.16, .159], [.31, .198], [.49, .23], [.45, .089], [.27, -.011], [.13, -.015]], palette.pale, .060);
  wingStripe(parent, side, [[.27, -.20], [.48, -.13], [.52, -.010], [.67, .019], [.71, .155], [.90, .184],
    [.85, .043], [.72, .02], [.69, -.11], [.54, -.151], [.49, -.251], [.29, -.311]], palette.indigo, .063);
  wingPlate(parent, side, [[.27, -.20], [.48, -.13], [.52, -.010], [.67, .019], [.71, .155], [.90, .184],
    [.85, .043], [.72, .02], [.69, -.11], [.54, -.151], [.49, -.251], [.29, -.311]], -.05, .012, palette.navy);
}

function flightFeathers(parent: Parameters<typeof wingPlate>[0], side: number) {
  wingPlate(parent, side, [[-.16, .265], [1.02, .29], [.945, .137], [.69, .10], [.665, -.052],
    [.48, -.114], [.45, -.235], [.28, -.268], [.237, -.36], [.038, -.37], [-.10, -.29]], 0, .082, palette.cream);
  wingStripe(parent, side, [[-.12, .249], [1.00, .277], [.922, .154], [.54, .108], [.38, .045], [-.08, .055]], palette.pale);
  wingStripe(parent, side, [[-.06, .25], [.61, .265], [.563, .175], [.36, .169], [.303, .069], [.203, .050],
    [.205, -.055], [.322, -.037], [.313, -.135], [.14, -.166], [.094, -.26], [-.035, -.247]], palette.indigo, .053);
  wingStripe(parent, side, [[.43, -.079], [.60, -.008], [.571, -.066], [.454, -.124]], palette.salt, .054);
  wingStripe(parent, side, [[.25, -.161], [.423, -.122], [.39, -.182], [.282, -.207]], palette.salt, .054);
  wingPlate(parent, side, [[-.08, .253], [.55, .27], [.499, .169], [.326, .137], [.28, .024], [.189, .007],
    [.189, -.115], [.075, -.165], [.022, -.265], [-.059, -.24]], -.05, .010, palette.navy);
}

function tail(parent: Parameters<typeof wingPlate>[0], side: number) {
  wingPlate(parent, side, [[-.052, .022], [.10, .047], [.19, -.82], [.10, -1.08], [-.04, -.77]], 0, .083, palette.salt);
  wingStripe(parent, side, [[-.037, -.015], [.072, .01], [.147, -.75], [.101, -1.032], [-.023, -.76]], palette.pale, .044);
  wingStripe(parent, side, [[-.015, -.707], [.151, -.69], [.152, -.828], [.10, -1.058], [.013, -.881]], palette.indigo, .053);
  wingStripe(parent, side, [[.037, -.84], [.11, -.775], [.116, -.859], [.087, -.935]], palette.salt, .062);
}

function createRidgeKite() {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, .42, -.014]);
  box(body, [.39, .38, .76], [0, .069, .014], palette.cream);
  box(body, [.33, .147, .61], [0, -.093, .029], palette.pale);
  box(body, [.32, .246, .295], [0, .162, .261], palette.ivory);
  box(body, [.27, .147, .26], [0, .089, -.387], palette.salt);
  const head = rig.part('head', body, [0, .299, .338]);
  box(head, [.328, .306, .337], [0, .037, .046], palette.pale);
  box(head, [.303, .086, .33], [0, .148, .10], palette.ivory);
  box(head, [.312, .143, .209], [0, -.014, .262], palette.amber);
  box(head, [.249, .126, .102], [0, -.070, .363], palette.beak);
  const jaw = rig.part('jaw', head, [0, -.090, .232]);
  box(jaw, [.249, .067, .204], [0, .008, .077], palette.beak);
  for (const side of [-1, 1]) {
    const prefix = side < 0 ? 'left' : 'right';
    box(head, [.023, .116, .118], [side * .167, .054, .102], palette.pupil);
    box(head, [.026, .089, .071], [side * .181, .052, .102], palette.teal);
    box(head, [.030, .058, .029], [side * .194, .049, .116], palette.pupil);
    box(head, [.031, .021, .016], [side * .198, .073, .135], palette.ivory);
    const lid = rig.part(`${prefix}Lid`, head, [side * .198, .154, .099]);
    box(lid, [.025, .099, .129], [0, 0, 0], palette.pale);
    const nearWing = rig.part(`${prefix}Wing`, body, [side * .153, .176, .076], [0, side * .09, side * -.12]);
    wing(nearWing, side);
    const tip = rig.part(`${prefix}Tip`, nearWing, [side * .762, .012, .05], [0, side * -.13, side * .03]);
    flightFeathers(tip, side);
    const fork = rig.part(`${prefix}Tail`, body, [side * .079, .116, -.348], [-.08, side * -.19, 0]);
    tail(fork, side);
    const leg = rig.part(`${prefix}Leg`, body, [side * .12, -.091, .06], [.16, 0, side * -.035]);
    box(leg, [.061, .201, .072], [0, -.051, 0], palette.salt);
    box(leg, [.112, .071, .098], [0, -.159, .046], palette.beak);
    for (const toe of [-1, 0, 1]) {
      box(leg, [.023, .043, .111], [toe * .043, -.180, .084 + (toe === 0 ? .020 : 0)], palette.amber);
      box(leg, [.020, .040, .036], [toe * .045, -.185, .148 + (toe === 0 ? .015 : 0)], palette.shadow);
    }
  }
  return rig.finish();
}

export const ridgeKite: Species = {
  id: 'ridge-kite',
  label: 'Ridge Kite',
  worldHeight: 6.8,
  targetY: 1.58,
  createRig: createRidgeKite,
  clips: ridgeKiteClips,
};
