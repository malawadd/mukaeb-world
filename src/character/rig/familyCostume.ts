import type { Object3D } from 'three';
import { defaultAppearance, type MukaebAppearance } from '../appearance';
import { box } from './geometry';

type Parent = 'mother' | 'father';

const familyLooks: Record<Parent, MukaebAppearance> = {
  mother: { ...defaultAppearance, paletteId: 'sage', skinToneId: 'warm-light', eyeStyleId: 'almond' },
  father: { ...defaultAppearance, paletteId: 'ochre', faceStyleId: 'serious' },
};

export function parentAppearance(parent: Parent, child: MukaebAppearance): MukaebAppearance {
  const look = familyLooks[parent];
  return { ...look, skinToneId: child.skinToneId === 'original' ? look.skinToneId : child.skinToneId };
}

export function addParentClothing(core: Object3D, parent: Parent) {
  if (parent === 'father') {
    box(core, [1.76, .20, 1.76], [0, 1.23, 0], '#855838');
    box(core, [1.78, .056, 1.78], [0, 1.18, 0], '#dbad63');
    return;
  }
  const shawl = box(core, [1.74, .28, .12], [0, .10, .85], '#81585b');
  shawl.rotation.z = -.07;
  box(core, [.71, .53, .095], [0, -.33, .53], '#b69175');
  for (const side of [-1, 1]) {
    box(core, [.045, .19, .14], [side * .73, .10 + side * -.05, .86], '#edd2a6');
  }
}
