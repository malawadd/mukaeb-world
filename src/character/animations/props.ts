import { ExtrudeGeometry, Group, Mesh, Shape } from 'three';
import { box, cylinder, material } from '../rig/geometry';

function solid(points: readonly (readonly [number, number])[], depth: number, color: string, bevel = 0) {
  const shape = new Shape();
  const [[x, y], ...rest] = points;
  shape.moveTo(x, y);
  rest.forEach(([px, py]) => shape.lineTo(px, py));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return new Mesh(geometry, material(color));
}

export function makeSword() {
  const sword = new Group();
  box(sword, [.125, .33, .104], [0, -.035, 0], '#51384b');
  box(sword, [.18, .09, .15], [0, -.23, 0], '#bb8953');
  sword.add(solid([[-.25, .12], [-.20, .25], [0, .21], [.20, .25], [.25, .12]], .15, '#d49d58', .015));
  sword.add(solid([[-.11, .25], [-.12, 1.20], [-.065, 1.40], [0, 1.56], [.065, 1.40], [.12, 1.20], [.11, .25]],
    .08, '#e4e6db', .026));
  box(sword, [.043, .98, .091], [0, .755, 0], '#568b9b');
  return sword;
}

export function makeShield() {
  const shield = new Group();
  shield.position.z = .235;
  shield.add(solid([[-.48, .40], [-.33, .55], [.33, .55], [.48, .40], [.43, -.20], [0, -.52], [-.43, -.20]],
    .125, '#b98959', .036));
  const face = solid([[-.39, .37], [-.27, .46], [.27, .46], [.39, .37], [.35, -.16], [0, -.41], [-.35, -.16]],
    .04, '#225b64', .012);
  face.position.z = .077;
  shield.add(face);
  const sun = box(shield, [.28, .28, .063], [0, .083, .12], '#e1ab60');
  sun.rotation.z = Math.PI / 4;
  const jewel = box(shield, [.13, .13, .065], [0, .083, .145], '#ffe4aa');
  jewel.rotation.z = sun.rotation.z;
  return shield;
}

export function makeItem(kind: 'cube' | 'bread' | 'bitten-bread' | 'bottle') {
  const item = new Group();
  if (kind === 'cube') {
    box(item, [.54, .54, .54], [0, 0, 0], '#cc974f');
    for (const z of [-.28, .28]) {
      const emblem = box(item, [.26, .26, .018], [0, 0, z], '#ffe6a4');
      emblem.rotation.z = Math.PI / 4;
    }
  } else if (kind === 'bottle') {
    cylinder(item, .133, .27, [0, .10, 0], '#378e86', 8);
    cylinder(item, .077, .13, [0, .30, 0], '#9cd8c0', 8);
    cylinder(item, .088, .06, [0, .395, 0], '#c39260', 8);
  } else {
    const top = kind === 'bread' ? [[-.11, .26], [.12, .23], [.18, .11]] as const
      : [[-.11, .26], [-.014, .245], [-.006, .157], [.068, .103], [.18, .11]] as const;
    item.add(solid([[-.17, -.09], [-.20, .095], ...top, [.16, -.09], [0, -.14]], .16, '#e0a76c', .016));
    box(item, [.09, .032, .017], [-.062, .087, .087], '#f7d8a3').rotation.z = .4;
  }
  return item;
}
