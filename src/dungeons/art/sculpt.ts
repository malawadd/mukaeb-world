import * as T from 'three';
import { Studio } from '../../workshop/elements/studio';
import { surfaceMap } from '../../workshop/materials';
import { block, disc, gem, group, ring, star } from '../../workshop/hands/forms';
import { carve } from '../../workshop/nature/forms';

export { band, block, disc, gem, group, ring, star, tau } from '../../workshop/hands/forms';
export const sides = [-1, 1];
export const shell = '#fff3ce',
  amber = '#ffc15c',
  ink = '#212442';
export type Point = [number, number, number];
export type Bone = T.Group;
export type Beat = { t: number; wind: number; burst: number; hurt: number; heat: number; fall: number };
type Animate = (beat: Beat) => void;

// A bone owns a rigid sculpture and zero or more independently driven children.
// Baking just its rigid children leaves the pivot and the animation intact.
export class Sculpture {
  root = new T.Group();
  private bones = new Set([this.root]);
  cues: Animate[] = [];
  constructor(public low: boolean) {}
  pivot(parent: Bone, at: Point = [0, 0, 0]) {
    const piece = group(parent, at);
    this.bones.add(piece);
    return piece;
  }
  finish() {
    const studio = new Studio({ root: this.root, low: this.low, texture: surfaceMap });
    const materials: T.MeshStandardMaterial[] = [];
    for (const bone of this.bones) {
      const fixed = new T.Group();
      for (const child of [...bone.children]) if (!this.bones.has(child as Bone)) fixed.add(child);
      if (!fixed.children.length) continue;
      studio.batch(fixed);
      fixed.children.forEach(child => {
        if (child instanceof T.Mesh && child.material instanceof T.MeshStandardMaterial) {
          child.material.roughness = 0.63;
          child.castShadow = !this.low;
          materials.push(child.material);
        }
      });
      bone.add(fixed);
    }
    return (beat: Beat) => {
      for (const fn of this.cues) fn(beat);
      for (const m of materials) m.emissive.setRGB(beat.hurt * 1.5 + beat.heat * 0.04, beat.hurt * 0.5, beat.hurt * 0.36);
    };
  }
}

export function puff(parent: Bone, at: Point, size: Point, color: string, taper = 0.68) {
  const [w, h, d] = size;
  return carve(
    parent,
    new T.Color(color).getHex(),
    at[0],
    at[1] - h / 2,
    at[2],
    w,
    h,
    d,
    [
      [0, taper],
      [0.19, 0.94],
      [0.42, 1],
      [0.72, 0.96],
      [0.89, 0.84],
      [1, taper],
    ],
    0.23,
  );
}

// Segmented, tapering bends in three dimensions. The overlap hides gaps at sharp turns.
export function branch(parent: Bone, points: Point[], radii: number[], paints: string[], faces = 7) {
  const up = new T.Vector3(0, 1, 0);
  for (let i = 1; i < points.length; i++) {
    const p = new T.Vector3(...points[i - 1]),
      q = new T.Vector3(...points[i]);
    const axis = q.clone().sub(p);
    const length = axis.length() + Math.min(radii[i], radii[i - 1]) * 0.25;
    const link = new T.Mesh(
      new T.CylinderGeometry(radii[i], radii[i - 1], length, faces),
      new T.MeshStandardMaterial({ color: paints[(i - 1) % paints.length] }),
    );
    link.position.lerpVectors(p, q, 0.5);
    link.quaternion.setFromUnitVectors(up, axis.normalize());
    parent.add(link);
  }
}

export function eyes(rig: Sculpture, head: Bone, at: Point, size: number, light: string, brows = true) {
  const pair = rig.pivot(head, [0, at[1], at[2]]);
  for (const s of sides) {
    const eye = group(pair, [s * at[0], 0, 0]);
    eye.scale.setScalar(size);
    eye.rotation.z = 0.13 * s;
    block(eye, [0, 0, 0], [0.24, 0.355, 0.096], ink, 0.056);
    block(eye, [0, -0.048, 0.051], [0.142, 0.191, 0.029], light, 0.034);
    star(eye, [-0.032, 0.045, 0.078], 0.058, '#ffffff', 4);
    if (brows) block(eye, [0, 0.163, 0.056], [0.35, 0.079, 0.062], ink, 0.025).rotation.z = s * 0.17;
  }
  rig.cues.push(({ t, wind, burst, hurt, fall }) => {
    const blink = Math.max(0, Math.sin(1.86 * t + 0.42)) ** 150;
    pair.scale.y = Math.max(0.07, 1 - 0.9 * blink - 0.33 * wind - 0.52 * hurt - 0.95 * fall + 0.22 * burst);
  });
}

export function seal(parent: Bone, at: Point, size: number, paint: string, points = 4) {
  const badge = group(parent, at);
  badge.scale.setScalar(size);
  disc(badge, [0, 0, 0], 1, 0.39, '#c26938', 8);
  disc(badge, [0, 0, 0.16], 0.89, 0.23, ink, 8);
  ring(badge, [0, 0, 0.22], 0.83, 0.067, amber);
  star(badge, [0, 0, 0.3], 0.73, paint, points);
  gem(badge, [0, 0, 0.45], [0.24, 0.24, 0.22], shell, true);
  return badge;
}

export function fan(parent: Bone, at: Point, width: number, length: number, color: string, edge: string) {
  const petal = group(parent, at);
  gem(petal, [0, length * 0.46, 0], [width, length * 0.59, width * 0.41], color);
  gem(petal, [0, length * 0.57, width * 0.18], [width * 0.48, length * 0.43, width * 0.32], edge);
  return petal;
}
