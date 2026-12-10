import { Geometry3D, Mesh3D, PhongMaterial, srgbToLinear, type Container3D } from '@pixi/3d';
import { waterShader } from '../../playground/renderers/worldMaterials';
import { surfaceFaces, type SurfaceArt } from './surfaceArt';

const colors = Array.from({ length: 256 }, (_, value) => srgbToLinear(value / 255));

function geometryFor(surface: SurfaceArt) {
  const faces = surfaceFaces(surface);
  if (!faces.length) return;
  const positions = new Float32Array(faces.length * 9);
  const normals = new Float32Array(positions.length);
  const pigments = new Float32Array(faces.length * 12);
  let xyz = 0, rgba = 0;
  for (const { corners, normal, color } of faces) {
    for (const { x, y, z } of corners) {
      positions[xyz] = x;
      normals[xyz++] = normal.x;
      positions[xyz] = y;
      normals[xyz++] = normal.y;
      positions[xyz] = z;
      normals[xyz++] = normal.z;
      pigments[rgba++] = colors[color >> 16 & 255];
      pigments[rgba++] = colors[color >> 8 & 255];
      pigments[rgba++] = colors[color & 255];
      pigments[rgba++] = 1;
    }
  }
  return new Geometry3D({ positions, normals, colors: pigments });
}

export function mountSurfaceMeshes(parent: Container3D, surfaces: readonly SurfaceArt[], waterMaterials?: PhongMaterial[]) {
  const materials = new Map<string, PhongMaterial>();
  const cleanup: (() => void)[] = [];
  for (const surface of surfaces) {
    const geometry = geometryFor(surface);
    if (!geometry) continue;
    const twoSided = !!surface.doubleSided;
    const water = !!waterMaterials && surface.finish === 'water';
    const appearance = `${twoSided}:${water}`;
    let material = materials.get(appearance);
    if (!material) {
      material = new PhongMaterial({ vertexColors: true, doubleSided: twoSided,
        extraBits: water ? [waterShader] : undefined, specularColor: water ? 0x90c8db : 0x111111,
        specularStrength: water ? .31 : .034, shininess: water ? 58 : 33 });
      if (water) waterMaterials.push(material);
      materials.set(appearance, material);
    }
    const mesh = new Mesh3D({ geometry, material, castShadow: surface.castShadow !== false, label: surface.id });
    parent.addChild(mesh);
    cleanup.push(() => { mesh.destroy(); geometry.destroy(); });
  }
  return () => {
    for (const dispose of cleanup) dispose();
    for (const material of materials.values()) material.destroy();
  };
}
