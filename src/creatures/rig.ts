import { ExtrudeGeometry, Group, Mesh, Shape, type Object3D } from 'three';
import { material } from '../character/rig/geometry';
import type { CreatureRig, Vec3 } from './model';

const zero: Vec3 = [0, 0, 0];

export function creatureRig() {
  const root = new Group();
  root.name = 'creature';
  const parts = new Map<string, { node: Group; position: Vec3; rotation: Vec3 }>();

  function part(name: string, parent: Object3D, position: Vec3 = zero, rotation: Vec3 = zero) {
    if (parts.has(name)) throw new Error(`Duplicate creature joint ${name}`);
    const node = new Group();
    node.name = name;
    node.position.set(...position);
    node.rotation.set(...rotation);
    parent.add(node);
    parts.set(name, { node, position, rotation });
    return node;
  }

  function finish(): CreatureRig {
    return {
      root,
      apply(pose) {
        for (const name of Object.keys(pose)) {
          if (!parts.has(name)) throw new Error(`Unknown joint ${name} on ${root.name}`);
        }
        for (const [name, rest] of parts) {
          const { node, position, rotation } = rest;
          const offset = pose[name]?.position ?? zero;
          const angles = pose[name]?.rotation ?? zero;
          node.position.set(position[0] + offset[0], position[1] + offset[1], position[2] + offset[2]);
          node.rotation.set(rotation[0] + angles[0], rotation[1] + angles[1], rotation[2] + angles[2]);
        }
      },
    };
  }

  return { root, part, finish };
}

export function prism(parent: Object3D, points: readonly (readonly [number, number])[], depth: number, color: string) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new Mesh(geometry, material(color));
  parent.add(mesh);
  return mesh;
}
