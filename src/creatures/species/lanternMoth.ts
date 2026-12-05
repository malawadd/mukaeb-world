import { Group } from 'three';
import { box } from '../../character/rig/geometry';
import type { Species } from '../model';
import { creatureRig, prism } from '../rig';
import { lanternMothClips } from './lanternMothMotion';
import { wingPlate, wingStripe } from './wingPlates';

const palette = {
  bark: '#71412c', seam: '#943e25', shadow: '#693321', wood: '#ab6636', trim: '#b57246',
  amber: '#e89b4a', apricot: '#f6bb62', gold: '#ffcf74', shine: '#ffe49a', honey: '#da8044',
  ink: '#4f271b', eye: '#ffda68',
};

function innerWing(parent: Group, side: number) {
  wingPlate(parent, side, [[0, .18], [.68, .06], [1.10, -.28], [.79, -.88], [.28, -.67]], 0, .076, palette.seam);
  wingStripe(parent, side, [[.05, .135], [.67, .018], [1.04, -.30], [.77, -.82], [.31, -.62]], palette.amber);
  wingStripe(parent, side, [[.07, .09], [.54, -.16], [.88, -.60], [.77, -.79], [.36, -.57]], palette.apricot, .052);
  wingStripe(parent, side, [[.10, .064], [.58, -.14], [.94, -.50], [.89, -.59], [.52, -.237]], palette.trim, .060);
  wingStripe(parent, side, [[.17, -.225], [.44, -.293], [.65, -.63], [.48, -.602]], palette.shine, .060);
  wingStripe(parent, side, [[.16, -.356], [.31, -.496], [.34, -.602], [.23, -.47]], palette.gold, .060);
  wingPlate(parent, side, [[.06, .133], [.68, .016], [1.03, -.30], [.76, -.81], [.31, -.63]], -.043, .010, palette.honey);
}

function wingTip(parent: Group, side: number) {
  wingPlate(parent, side, [[-.18, .09], [.09, .12], [.40, -.05], [.50, -.42], [.12, -.67], [-.23, -.51]], 0, .071, palette.seam);
  wingStripe(parent, side, [[-.13, .055], [.085, .073], [.35, -.08], [.435, -.406], [.114, -.605], [-.19, -.485]], palette.apricot);
  wingStripe(parent, side, [[-.02, .045], [.09, .05], [.34, -.19], [.409, -.405], [.11, -.573], [-.151, -.479]], palette.gold, .052);
  wingStripe(parent, side, [[.012, -.24], [.19, -.14], [.30, -.37], [.173, -.455], [.10, -.341], [.18, -.286], [.215, -.353], [.245, -.328], [.176, -.215], [.07, -.275]], palette.honey, .060);
  wingPlate(parent, side, [[-.125, .048], [.09, .071], [.35, -.08], [.425, -.405], [.112, -.60], [-.184, -.482]], -.042, .012, palette.amber);
}

function antenna(parent: Group, side: number) {
  const outline: [number, number][] = [
    [.012, -.045], [.117, .137], [.206, .132], [.20, .222], [.315, .205], [.315, .075],
    [.244, .071], [.244, .115], [.273, .115], [.273, .165], [.24, .167], [.242, .104],
    [.156, .097], [.077, -.047],
  ];
  const feeler = prism(parent, outline.map(([x, y]) => [x * side, y]), .052, palette.wood);
  feeler.position.z = .018;
}

function createLanternMoth() {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, .47, 0]);
  box(body, [.34, .42, .53], [0, .02, -.02], palette.bark);
  for (let ring = 0; ring < 4; ring++) {
    const width = .36 - ring * .042;
    box(body, [width, .125, .136], [0, .08 - ring * .035, -.124 - ring * .093], ring % 2 ? palette.wood : palette.trim);
    box(body, [width * .76, .165, .077], [0, .049 - ring * .034, -.14 - ring * .091], palette.shadow);
  }
  const head = rig.part('head', body, [0, .227, .238]);
  box(head, [.38, .345, .263], [0, 0, 0], palette.wood);
  box(head, [.405, .087, .277], [0, .145, -.001], palette.trim);
  box(head, [.283, .061, .051], [0, -.145, .118], palette.shadow);
  const proboscis = rig.part('proboscis', head, [0, -.120, .104], [1.66, 0, 0]);
  box(proboscis, [.037, .041, .145], [0, -.03, .064], palette.bark);
  box(proboscis, [.031, .069, .052], [0, -.066, .121], palette.honey);
  for (const side of [-1, 1]) {
    const prefix = side < 0 ? 'left' : 'right';
    box(head, [.082, .146, .028], [side * .113, -.002, .139], palette.ink);
    box(head, [.050, .110, .018], [side * .113, -.007, .158], palette.eye);
    box(head, [.020, .038, .008], [side * .110, .011, .171], palette.shine);
    const lid = rig.part(`${prefix}Lid`, head, [side * .113, .142, .164]);
    box(lid, [.093, .145, .020], [0, 0, 0], palette.wood);
    antenna(rig.part(`${prefix}Antenna`, head, [side * .082, .180, -.036], [.15, side * .07, 0]), side);
    const wing = rig.part(`${prefix}Wing`, body, [side * .145, .271, -.05], [.11, side * -.035, side * -.25]);
    innerWing(wing, side);
    wingTip(rig.part(`${prefix}Tip`, wing, [side * .731, 0, -.30]), side);
    const leg = rig.part(`${prefix}Leg`, body, [side * .132, -.126, .071], [-.13, side * .10, side * .08]);
    box(leg, [.079, .177, .086], [0, -.054, .006], palette.bark);
    box(leg, [.071, .124, .076], [side * .024, -.171, .044], palette.shadow);
    box(leg, [.091, .062, .134], [side * .024, -.246, .089], palette.wood);
    const back = new Group();
    back.position.set(side * .131, -.118, -.205);
    back.rotation.set(.32, 0, side * .20);
    body.add(back);
    box(back, [.064, .20, .067], [0, -.04, 0], palette.shadow);
    box(back, [.071, .063, .086], [0, -.16, -.035], palette.bark);
  }
  return rig.finish();
}

export const lanternMoth: Species = {
  id: 'lantern-moth',
  label: 'Lantern Moth',
  worldHeight: 4.85,
  targetY: 1.38,
  createRig: createLanternMoth,
  clips: lanternMothClips,
};
