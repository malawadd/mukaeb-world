import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { attachAnimationRig } from '../../character/animations/rig';
import type { ResolvedPose } from '../../character/animations/model';
import { costumeColors, defaultAppearance, type MukaebAppearance } from '../../character/appearance';
import type { FaceReaction } from '../../character/faceDrawing';
import { drawFace } from '../../character/rig/characterTextures';
import { box, material, texture } from '../../character/rig/geometry';
import { createNativeObject, createNativeRig } from '../../playground/renderers/pixiRig';
import { babyReveal, type Placement, type swaddleBlocking } from './blocking';

type Parent = 'mother' | 'father';
type Wardrobe = Parent | 'child' | 'adult';

const familyLooks: Record<Parent, MukaebAppearance> = {
  mother: { ...defaultAppearance, paletteId: 'sage', skinToneId: 'warm-light', eyeStyleId: 'almond' },
  father: { ...defaultAppearance, paletteId: 'ochre', faceStyleId: 'serious' },
};

function parentAppearance(parent: Parent, child: MukaebAppearance): MukaebAppearance {
  const look = familyLooks[parent];
  return { ...look, skinToneId: child.skinToneId === 'original' ? look.skinToneId : child.skinToneId };
}

function addClothing(core: Object3D, wardrobe: Exclude<Wardrobe, 'adult'>, appearance: MukaebAppearance) {
  if (wardrobe === 'mother') {
    const shawl = box(core, [1.74, .28, .12], [0, .10, .85], '#81585b');
    shawl.rotation.z = -.07;
    box(core, [.71, .53, .095], [0, -.33, .53], '#b69175');
    for (const side of [-1, 1]) {
      box(core, [.045, .19, .14], [side * .73, .10 + side * -.05, .86], '#edd2a6');
    }
    return;
  }
  if (wardrobe === 'father') {
    box(core, [1.76, .20, 1.76], [0, 1.23, 0], '#855838');
    box(core, [1.78, .056, 1.78], [0, 1.18, 0], '#dbad63');
    return;
  }
  const palette = costumeColors(appearance);
  box(core, [1.70, .21, 1.70], [0, .09, 0], palette.blue);
  box(core, [1.72, .044, 1.72], [0, .17, 0], palette.cream);
  const scarf = box(core, [.32, .39, .12], [.50, -.095, .87], palette.light);
  scarf.rotation.z = .24;
  box(scarf, [.28, .035, .017], [0, -.14, .067], palette.cream);
  box(scarf, [.075, .032, .017], [-.06, -.052, .067], palette.cream);
}

export function makePerformer(wardrobe: Wardrobe, appearance: MukaebAppearance, options: { equipment?: boolean } = {}) {
  let apply!: (pose: ResolvedPose) => void;
  const look = wardrobe === 'mother' || wardrobe === 'father' ? parentAppearance(wardrobe, appearance) : appearance;
  const native = createNativeRig(look, (rig) => {
    if (wardrobe !== 'adult') {
      const core = rig.root.getObjectByName('rigid-cube')?.parent;
      if (!core) throw new Error('Missing the Mukaeb body for the origin costume.');
      addClothing(core, wardrobe, look);
    }
    apply = attachAnimationRig(rig, { equipment: options.equipment ?? false }).apply;
  });
  native.root.label = `origin-${wardrobe}`;
  return {
    root: native.root,
    draw({ point, yaw, scale }: Placement, pose: ResolvedPose) {
      native.root.position.set(...point);
      native.root.rotation.y = yaw;
      native.root.scale.set(scale);
      apply(pose);
      native.sync();
    },
    destroy: native.destroy,
  };
}

export function makeNewborn(appearance: MukaebAppearance) {
  const source = new Group();
  source.name = 'origin-newborn';
  const palette = costumeColors(appearance);
  const face = texture((context) => drawFace(context, appearance, { blink: 1 }));
  const hoodMaterial = material(palette.cream);
  const head = new Mesh(new BoxGeometry(.55, .51, .47), [
    hoodMaterial, hoodMaterial, material(palette.light), hoodMaterial,
    new MeshStandardMaterial({ map: face.map, roughness: 1 }), hoodMaterial,
  ]);
  head.position.set(0, .19, .034);
  source.add(head);
  box(source, [.57, .085, .475], [0, .43, .032], palette.light);
  box(source, [.56, .59, .42], [0, -.20, .027], palette.cream);
  box(source, [.47, .14, .39], [0, -.49, .025], palette.blue);
  for (const [index, side] of [-1, 1].entries()) {
    const fold = box(source, [.56, .135, .047], [0, -.145 - index * .105, .251 + index * .018], index ? palette.blue : palette.light);
    fold.rotation.z = side * .33;
    for (const x of [-1, 1]) box(fold, [.040, .02, .012], [x * .16, -.043, .027], palette.cream);
  }
  const fist = box(source, [.104, .087, .075], [.18, -.092, .298], palette.skin);
  fist.rotation.z = .15;
  const native = createNativeObject(source);
  let expression = '';
  return {
    root: native.root,
    draw(seconds: number, placement: ReturnType<typeof swaddleBlocking>, reduced: boolean) {
      native.root.position.set(...placement.point);
      native.root.rotation.set(-.085, placement.yaw, placement.roll);
      const age = seconds - babyReveal;
      const crying = age < 1.55;
      const asleep = age > 4.5 && (age < 11 || age > 29);
      const blink = !reduced && age % 3.55 > 3.42;
      const next = crying ? 'cry' : asleep || blink ? 'blink' : 'awake';
      if (next !== expression) {
        const reaction: FaceReaction = crying ? { expression: 'hurt', blink: .9 } : asleep || blink ? { blink: 1 } : { happy: true };
        drawFace(face.ctx, appearance, reaction);
        face.map.needsUpdate = true;
        expression = next;
      }
      fist.rotation.z = .15 + (reduced ? 0 : .14 * Math.sin(age * (crying ? 11 : 2.5)));
      native.sync();
    },
    destroy: native.destroy,
  };
}
