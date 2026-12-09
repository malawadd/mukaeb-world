import { BatchedMesh3D, Container3D, CubeGeometry, Geometry3D, Matrix4, Mesh3D, PhongMaterial, RenderPassBit } from '@pixi/3d';
import type { EnvironmentStyle } from '../environment';
import { buildArtGeometry } from './artGeometry';
import { artFinishes, makeArtCanvas, makeArtTexture, paintArtTexture, type ArtTexture } from './artTextures';
import { terrainVertexColor, type Tile } from './groundArt';
import type { CubeArt, Finish } from './cubeArt';
import { writeTerrainNormal } from './terrainShading';

type TerrainSample = (x: number, z: number) => number;

function tileGeometry(tiles: readonly Tile[], heightAt?: TerrainSample) {
  const positions = new Float32Array(tiles.length * 18);
  const normals = new Float32Array(positions.length);
  const colors = new Uint8Array(tiles.length * 24);
  const uvs = new Float32Array(tiles.length * 12);
  const indices = [0, 1, 2, 0, 2, 3] as const;
  let vertex = 0;
  for (const { corners, color, terrainShade } of tiles) {
    for (const index of indices) {
      const { x, y, z } = corners[index], xyz = vertex * 3, rgba = vertex * 4, uv = vertex * 2;
      const pigment = heightAt || terrainShade === undefined ? color : terrainVertexColor(x, z);
      positions[xyz] = x;
      positions[xyz + 1] = y;
      positions[xyz + 2] = z;
      if (heightAt) {
        const east = heightAt(x - .22, z) - heightAt(x + .22, z);
        const south = heightAt(x, z - .22) - heightAt(x, z + .22);
        const length = Math.hypot(east, .44, south);
        normals[xyz] = east / length;
        normals[xyz + 1] = .44 / length;
        normals[xyz + 2] = south / length;
      } else if (terrainShade === undefined) normals[xyz + 1] = 1;
      else writeTerrainNormal(normals, xyz, x, z);
      colors[rgba] = pigment >> 16 & 255;
      colors[rgba + 1] = pigment >> 8 & 255;
      colors[rgba + 2] = pigment & 255;
      colors[rgba + 3] = 255;
      uvs[uv] = x / 4;
      uvs[uv + 1] = z / 4;
      vertex++;
    }
  }
  return new Geometry3D({ positions, normals, colors, uvs });
}

type Cleanup = (() => void) & { opacity: (opacity: number) => void };

function alphaBand(cube: CubeArt, layerAlpha = 1) {
  return Math.round(Math.max(.1, Math.min(1, (cube.alpha ?? 1) * layerAlpha)) * 10) / 10;
}

export function makeMeshBatches(createTexture = makeArtTexture) {
  const geometry = new CubeGeometry();
  const dressed = buildArtGeometry('dressed');
  const outcrop = buildArtGeometry('outcrop');
  const textures = new Map<ArtTexture, NonNullable<ReturnType<typeof makeArtTexture>>>();
  let textureStyle: EnvironmentStyle = 'classic';
  let pendingStyle: EnvironmentStyle | undefined;
  let preparedFinishes = 0;
  const staging = new Map<ArtTexture, CanvasRenderingContext2D>();
  const materials = new Map<number | string, PhongMaterial>();
  const matrix = new Matrix4();

  function textureFor(finish?: Finish | ArtTexture) {
    if (!finish || finish === 'lamp') return undefined;
    const cached = textures.get(finish);
    if (cached) return cached;
    const created = createTexture(finish, textureStyle);
    if (created) textures.set(finish, created);
    return created;
  }

  function applyFinish(style: EnvironmentStyle) {
    if (pendingStyle !== style) {
      preparedFinishes = 0;
      pendingStyle = style;
    }
    if (style === textureStyle) return true;

    const end = Math.min(artFinishes.length, preparedFinishes + 2);
    for (; preparedFinishes < end; preparedFinishes++) {
      const finish = artFinishes[preparedFinishes];
      const prepared = staging.get(finish);
      if (prepared) paintArtTexture(prepared, finish, style);
      else {
        const context = makeArtCanvas(finish, style)?.getContext('2d');
        if (context) staging.set(finish, context);
      }
    }
    if (preparedFinishes !== artFinishes.length) return false;

    for (const [finish, texture] of textures) {
      const image = staging.get(finish)?.canvas;
      const context = texture.source.resource.getContext('2d');
      if (!image || !context) continue;
      context.drawImage(image, 0, 0);
      texture.source.update();
    }
    textureStyle = style;
    return true;
  }

  const terrainMaterial = new PhongMaterial({ vertexColors: true, baseColorTexture: textureFor('sand'), specularStrength: 0 });

  function materialFor(cube: CubeArt, alpha: number, blend: boolean) {
    const { color, finish } = cube;
    const key = !finish && alpha === 1 && !blend ? color : `${color}:${finish ?? ''}:${alpha}:${blend}`;
    let material = materials.get(key);
    if (!material) {
      material = new PhongMaterial({
        baseColor: color,
        baseColorTexture: textureFor(finish),
        specularStrength: finish === 'tile' ? .21 : finish === 'water' ? .34 : .012,
        shininess: finish === 'water' ? 62 : 28,
        emissive: finish === 'lamp' ? { color, strength: .65 } : undefined,
        alphaMode: blend ? 'blend' : 'opaque', alpha,
      });
      materials.set(key, material);
    }
    return material;
  }

  function shapeFor(cube: CubeArt) {
    return cube.shape === 'outcrop' ? outcrop : cube.shape === 'dressed' ? dressed : geometry;
  }

  function applyMaterial(batch: BatchedMesh3D, cube: CubeArt, index: number, alpha: number, keepBlend = false) {
    const blend = keepBlend || alpha < 1;
    batch.setMaterialAt(index, materialFor(cube, alpha, blend));
    batch.setPassesAt(index, blend ? RenderPassBit.TRANSPARENT : RenderPassBit.OPAQUE);
  }

  function updatePlacement(batch: BatchedMesh3D, current: CubeArt, index: number) {
    const sine = Math.sin(current.yaw ?? 0), cosine = Math.cos(current.yaw ?? 0);
    matrix.set(
      cosine * current.w, 0, sine * current.d, current.x,
      current.riseX ?? 0, current.h, current.riseZ ?? 0, current.y + current.h * .5,
      -sine * current.w, 0, cosine * current.d, current.z,
      0, 0, 0, 1,
    );
    batch.setMatrixAt(index, matrix);
  }

  function tileMesh(parent: Container3D, tiles: readonly Tile[], heightAt?: TerrainSample, receiveShadow = false) {
    const geometry = tileGeometry(tiles, heightAt);
    const mesh = new Mesh3D({ geometry, material: terrainMaterial, castShadow: false, receiveShadow });
    parent.addChild(mesh);
    return () => { mesh.destroy(); geometry.destroy(); };
  }

  function staticCubes(parent: Container3D, boxes: readonly CubeArt[], fade: boolean | 'blend' = false): Cleanup {
    if (!boxes.length) return Object.assign(() => {}, { opacity() {} });
    const batch = new BatchedMesh3D({ size: boxes.length, cull: 'off' });
    const keepBlend = fade === 'blend';
    boxes.forEach((cube, index) => {
      batch.setGeometryAt(index, shapeFor(cube));
      applyMaterial(batch, cube, index, alphaBand(cube), keepBlend);
      updatePlacement(batch, cube, index);
    });
    parent.addChild(batch);
    let applied = 1;
    return Object.assign(() => batch.destroy(), {
      opacity(opacity: number) {
        if (!fade) return;
        batch.visible = opacity >= .05;
        const next = Math.round(opacity * 10) / 10;
        if (!batch.visible || next === applied) return;
        applied = next;
        for (const [index, cube] of boxes.entries()) applyMaterial(batch, cube, index, alphaBand(cube, next), keepBlend);
      },
    });
  }

  function dynamicCubes(parent: Container3D) {
    let batch: BatchedMesh3D | undefined;
    const appearances: CubeArt[] = [];
    let active = 0;
    return {
      draw(boxes: readonly CubeArt[]) {
        if (!boxes.length && !batch) return;
        if (!batch || boxes.length > batch.size) {
          batch?.destroy();
          batch = new BatchedMesh3D({ size: 2 ** Math.ceil(Math.log2(Math.max(64, boxes.length))), cull: 'off' });
          parent.addChild(batch);
          appearances.length = 0;
          active = 0;
        }
        const mesh = batch;
        for (const [index, cube] of boxes.entries()) {
          const previous = appearances[index];
          if (!previous) {
            mesh.setGeometryAt(index, shapeFor(cube));
            applyMaterial(mesh, cube, index, alphaBand(cube));
          } else {
            if (previous.shape !== cube.shape) mesh.setGeometryAt(index, shapeFor(cube));
            if (previous.color !== cube.color || previous.finish !== cube.finish || previous.alpha !== cube.alpha) {
              applyMaterial(mesh, cube, index, alphaBand(cube));
            }
            if (index >= active) mesh.setVisibleAt(index, true);
          }
          appearances[index] = cube;
          updatePlacement(mesh, cube, index);
        }
        for (let i = boxes.length; i < active; i++) mesh.setVisibleAt(i, false);
        active = boxes.length;
      },
      destroy() { batch?.destroy(); },
    };
  }

  return {
    tileMesh, staticCubes, dynamicCubes, applyFinish,
    get residentTextures() { return textures.size; },
    destroy() {
      geometry.destroy();
      dressed.destroy();
      outcrop.destroy();
      terrainMaterial.destroy();
      for (const material of materials.values()) material.destroy();
      for (const texture of textures.values()) texture.destroy(true);
      staging.clear();
    },
  };
}
