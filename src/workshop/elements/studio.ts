import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StudioKit, Study } from '../types';

export const tau = Math.PI * 2;
export const seed = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 78.233 + 19.13) * 43758.5453, 1);
export type Paint = number | T.Material;
export type XYZ = [number, number, number];
export const polar = (a: number, y: number, r: number): XYZ => [Math.sin(a) * r, y, Math.cos(a) * r];
export const unlit = (color: number) => new T.MeshBasicMaterial({ color });

export class Studio {
  fixed = new T.Group();
  motion: Study['sample'][] = [];
  private materials = new Map<string, T.Material>();
  private cube = new T.BoxGeometry();
  private bevel = new RoundedBoxGeometry(1, 1, 1, 1, .105);
  private jewel = new T.OctahedronGeometry();
  constructor(public kit: StudioKit) {}

  paint(color: number, tile?: string) {
    const key = color + (tile ?? '');
    if (!this.materials.has(key)) this.materials.set(key, new T.MeshStandardMaterial({
      color, map: tile ? this.kit.texture(tile) : null, flatShading: true, roughness: .76,
    }));
    return this.materials.get(key)!;
  }

  group(pos: XYZ, parent = this.fixed) {
    const group = new T.Group();
    group.position.set(...pos);
    parent.add(group);
    return group;
  }

  mesh(geometry: T.BufferGeometry, paint: Paint, pos: XYZ, parent = this.fixed) {
    const mesh = new T.Mesh(geometry, typeof paint === 'number' ? this.paint(paint) : paint);
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }

  block(pos: XYZ, size: XYZ, paint: Paint, parent = this.fixed, bevel = false) {
    const mesh = this.mesh(bevel ? this.bevel : this.cube, paint, pos, parent);
    mesh.scale.set(...size);
    return mesh;
  }

  drum(pos: XYZ, top: number, base: number, h: number, n: number, paint: Paint, parent = this.fixed) {
    return this.mesh(new T.CylinderGeometry(top, base, h, n), paint, pos, parent);
  }

  gem(pos: XYZ, size: XYZ, paint: Paint, parent = this.fixed) {
    const mesh = this.mesh(this.jewel, paint, pos, parent);
    mesh.scale.set(...size);
    return mesh;
  }

  shadow(pos: XYZ, w: number, d: number, opacity = .32) {
    const mat = new T.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, color: 0x3d1b26 });
    const mesh = this.mesh(new T.CircleGeometry(1, 12), mat, pos, this.kit.root);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(w, d, 1);
    return mesh;
  }

  // Bake parts that move together in the joint's own coordinates. Each map needs one draw.
  batch(group: T.Group, destination = group) {
    const batches = new Map<T.Texture | null | 'glow', T.BufferGeometry[]>();
    const copies = new Set<T.BufferGeometry>();
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const transform = new T.Matrix4();
    group.traverse(child => {
      if (!(child instanceof T.Mesh)) return;
      const { geometry, material } = child;
      const key = material.isMeshBasicMaterial ? 'glow' : material.map;
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      g.applyMatrix4(transform.multiplyMatrices(inverse, child.matrixWorld));
      const tint = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
      const { r, g: green, b } = material.color;
      for (let i = 0; i < tint.count; i++) tint.setXYZ(i, r, green, b);
      g.setAttribute('color', tint);
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key)!.push(g);
      copies.add(geometry);
    });
    group.clear();
    for (const [map, list] of batches) {
      const material = map === 'glow' ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshStandardMaterial({ map, vertexColors: true, flatShading: true, roughness: .76 });
      destination.add(new T.Mesh(mergeGeometries(list), material));
      list.forEach(g => g.dispose());
    }
    copies.delete(this.cube);
    copies.delete(this.bevel);
    copies.delete(this.jewel);
    copies.forEach(g => g.dispose());
  }

  finish(): Study {
    this.batch(this.fixed, this.kit.root);
    const sample = (phase: number) => this.motion.forEach(animate => animate(phase === 1 ? 0 : phase));
    sample(0);
    return { sample };
  }
}
