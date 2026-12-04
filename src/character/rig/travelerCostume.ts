import * as THREE from 'three';
import type { CostumeColors } from '../appearance';
import { box, cylinder, material } from './geometry';

export function createTravelerDetails(parent: THREE.Group, palette: CostumeColors) {
  const root = new THREE.Group(); root.name = 'traveler-details'; parent.add(root);
  for (const side of [-1, 1]) for (const top of [false, true]) {
    const x = side * .82, y = top ? 1.64 : .01;
    const patch = new THREE.Shape(); patch.moveTo(0, 0); patch.lineTo(-side * .28, 0); patch.lineTo(0, top ? -.28 : .28); patch.closePath();
    const corner = new THREE.Mesh(new THREE.ShapeGeometry(patch), material(palette.leather));
    corner.position.set(x, y, .831); root.add(corner);
    const rivet = cylinder(root, .025, .015, [x - side * .075, y + (top ? -.075 : .075), .845], palette.brass, 8); rivet.rotation.x = Math.PI / 2;
    box(root, [.045, .24, 1.64], [side * .835, top ? 1.52 : .13, 0], palette.leather);
  }
  const strap = box(root, [.1, .84, .045], [.04, -.4, .51], palette.leather); strap.rotation.z = -.46;
  box(root, [.17, .16, .05], [.06, -.39, .54], palette.brass);
  box(root, [.09, .08, .055], [.06, -.39, .57], palette.leather);
  box(root, [.69, .08, .05], [0, -.65, .52], palette.leather);
  const satchel = new THREE.Group(); satchel.name = 'traveler-satchel'; satchel.position.set(-.46, -.39, -.91); root.add(satchel);
  box(satchel, [.57, .55, .25], [0, 0, 0], palette.leather);
  box(satchel, [.6, .2, .28], [0, .19, -.02], '#8f6544');
  box(satchel, [.1, .22, .035], [0, .03, -.15], palette.brass);
  box(satchel, [.045, .1, .04], [0, .04, -.18], palette.leather);
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}
