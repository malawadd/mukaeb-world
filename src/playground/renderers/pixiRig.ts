import { Container3D, Geometry3D, Mesh3D, PhongMaterial } from '@pixi/3d';
import { CanvasSource, Texture } from 'pixi.js';
import {
  type BufferAttribute, type BufferGeometry, DoubleSide, type MeshStandardMaterial,
  Mesh, type Object3D, type Texture as ThreeTexture,
} from 'three';
import type { MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { disposeTree } from '../../character/rig/geometry';

function attributes(geometry: BufferGeometry) {
  const uvs = geometry.getAttribute('uv') as BufferAttribute | undefined;
  const positions = geometry.getAttribute('position') as BufferAttribute;
  const normals = geometry.getAttribute('normal') as BufferAttribute;
  const flipped = uvs && new Float32Array(uvs.count * 2);
  if (flipped && uvs) {
    for (let i = 0; i < uvs.count; i++) {
      flipped[i * 2] = uvs.getX(i);
      flipped[i * 2 + 1] = 1 - uvs.getY(i);
    }
  }
  return { positions: new Float32Array(positions.array), normals: new Float32Array(normals.array), uvs: flipped };
}

export function createNativeRig(appearance: MukaebAppearance, prepare?: (rig: ReturnType<typeof createMukaeb>) => void) {
  const rig = createMukaeb(appearance);
  try {
    prepare?.(rig);
  } catch (error) {
    disposeTree(rig.root);
    throw error;
  }
  return { rig, ...createNativeObject(rig.root) };
}

export function createNativeObject(sourceRoot: Object3D) {
  const nodes: { source: Object3D; target: Container3D }[] = [];
  const materials = new Map<MeshStandardMaterial, PhongMaterial>();
  const textures = new Map<ThreeTexture, { texture: Texture; version: number }>();
  const geometries: Geometry3D[] = [];
  const root = new Container3D({ label: sourceRoot.name });

  const mappedMaterial = (material: MeshStandardMaterial) => {
    const existing = materials.get(material);
    if (existing) return existing;
    let texture;
    if (material.map) {
      let entry = textures.get(material.map);
      if (!entry) {
        if (!(material.map.image instanceof HTMLCanvasElement)) throw new Error('A character texture needs a canvas');
        const source = new CanvasSource({ resource: material.map.image, scaleMode: 'linear' });
        entry = { texture: new Texture({ source }), version: material.map.version };
        textures.set(material.map, entry);
      }
      texture = entry.texture;
    }
    const mapped = new PhongMaterial({
      baseColor: material.color.getHex(),
      baseColorTexture: texture,
      doubleSided: material.side === DoubleSide,
      specularStrength: .06,
      shininess: 20,
    });
    materials.set(material, mapped);
    return mapped;
  };

  const addObject = (source: Object3D, target: Container3D) => {
    nodes.push({ source, target });
    if (source instanceof Mesh) {
      const geometry = source.geometry as BufferGeometry;
      const vertexAttributes = attributes(geometry);
      const parts = Array.isArray(source.material) ? source.material : [source.material];
      const groups = parts.length === 1
        ? [{ start: 0, count: geometry.index?.count ?? vertexAttributes.positions.length / 3, materialIndex: 0 }]
        : geometry.groups;
      for (const group of groups) {
        const Indices = vertexAttributes.positions.length / 3 > 65535 ? Uint32Array : Uint16Array;
        const indices = new Indices(group.count);
        for (let i = 0; i < group.count; i++) indices[i] = geometry.index?.getX(group.start + i) ?? group.start + i;
        const adapted = new Geometry3D({ ...vertexAttributes, indices });
        geometries.push(adapted);
        target.addChild(new Mesh3D({ geometry: adapted, material: mappedMaterial(parts[group.materialIndex ?? 0]) }));
      }
    }
    for (const child of source.children) {
      const mounted = new Container3D({ label: child.name || null });
      target.addChild(mounted);
      addObject(child, mounted);
    }
  };
  const destroy = () => {
    root.destroy({ children: true });
    geometries.forEach((geometry) => geometry.destroy());
    materials.forEach((material) => material.destroy());
    textures.forEach(({ texture }) => texture.destroy(true));
    disposeTree(sourceRoot);
  };
  try {
    for (const child of sourceRoot.children) {
      const target = new Container3D({ label: child.name || null });
      root.addChild(target);
      addObject(child, target);
    }
  } catch (error) {
    destroy();
    throw error;
  }
  return {
    root, destroy,
    sync() {
      for (const { source, target } of nodes) {
        const { position, quaternion, scale, visible } = source;
        target.position.set(position.x, position.y, position.z);
        target.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
        target.scale.set(scale.x, scale.y, scale.z);
        target.visible = visible;
      }
      for (const [source, entry] of textures) {
        if (entry.version === source.version) continue;
        entry.version = source.version;
        entry.texture.source.update();
      }
    },
  };
}
