import * as T from 'three';
import { texture } from '../../character/rig/geometry';
import { surfaceCanvas } from '../../workshop/materials';
import type { BossId } from '../catalog';
import { engrave } from './paving';
import type { Palette } from './light';

type Piece = { matrix: T.Matrix4; color: T.Color };

export class Blocks {
  private pieces: Piece[] = [];
  private inlays: Piece[] = [];
  private temp = new T.Object3D();

  add(x: number, y: number, z: number, width: number, height: number, depth: number,
    color: string, bright = false, yaw = 0, roll = 0) {
    const t = this.temp;
    t.position.set(x, y, z);
    t.rotation.set(0, yaw, roll);
    t.scale.set(width, height, depth);
    t.updateMatrix();
    const pieces = bright ? this.inlays : this.pieces;
    pieces.push({ matrix: t.matrix.clone(), color: new T.Color(color) });
  }

  finish(parent: T.Group, low: boolean) {
    for (const pieces of [this.pieces, this.inlays]) {
      if (!pieces.length) continue;
      const lit = pieces === this.inlays;
      const surface = lit ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({ roughness: .79 });
      const mesh = new T.InstancedMesh(new T.BoxGeometry(), surface, pieces.length);
      pieces.forEach((piece, i) => {
        mesh.setMatrixAt(i, piece.matrix);
        mesh.setColorAt(i, piece.color);
      });
      mesh.receiveShadow = mesh.castShadow = !lit && !low;
      parent.add(mesh);
    }
  }
}

export function enamel(id: BossId, p: Palette, low: boolean) {
  const size = low ? 256 : 512;
  const tiles = { gloves: 'marble', gauntlets: 'brick', cannon: 'crystal', frost: 'ice', bloom: 'moss', sun: 'sand', magnet: 'copper' };
  const { map } = texture((ctx, w) => {
    ctx.scale(w / 512, w / 512);
    ctx.fillStyle = p.dark;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = col * 128, y = row * 128;
      const seed = (row * 14 + col * 7) % 9;
      ctx.globalAlpha = .73 + seed * .032;
      ctx.fillStyle = p.stone;
      ctx.fillRect(x + 1, y + 1, 125, 125);
      ctx.globalAlpha = .18;
      ctx.fillStyle = '#fff6da';
      ctx.fillRect(x + 1, y + 1, 124, 3);
      ctx.fillRect(x + 1, y + 1, 2, 121);
      ctx.globalAlpha = .14;
      ctx.drawImage(surfaceCanvas(tiles[id]), x + 2, y + 2, 123, 123);
    }
    engrave(ctx, id, p);
  }, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = low ? 1 : 4;
  return new T.MeshStandardMaterial({ map, roughness: .71, metalness: .055 });
}

// A skewed bridge and an irregular hall can use the same world-scale tile coordinates.
export function pave(parent: T.Group, material: T.Material, rim: T.Vector3[]) {
  const coords: number[] = [], uvs: number[] = [], indices: number[] = [];
  rim.forEach(({ x, y, z }, i) => {
    coords.push(x, y, z);
    uvs.push(x / 8 + .5, -z / 8 + .5);
    if (i > 1) indices.push(0, i, i - 1);
  });
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  const surface = new T.Mesh(g, material);
  surface.receiveShadow = true;
  parent.add(surface);
}

export function arch(blocks: Blocks, p: Palette, x: number, y: number, z: number, width: number, high: number) {
  const half = width / 2;
  for (const side of [-1, 1]) {
    const px = x + side * (half + 1.16);
    blocks.add(px, y + high / 2, z, 2.35, high, 2.7, p.dark);
    blocks.add(px, y + high / 2, z + 1.37, 1.6, high, .35, p.stone);
    blocks.add(px, y + high * .47, z + 1.58, .18, high * .63, .05, p.light, true);
    for (const h of [.31, 1.22, high * .76, high - .53]) {
      blocks.add(px, y + h, z, 3, .52, 3.17, p.stone);
      blocks.add(px, y + h + .24, z, 3.1, .13, 3.26, p.trim);
    }
    const run = width * .25;
    for (let step = 0; step < 4; step++) {
      const length = run * (step + 1) / 4;
      const h = high - 2.17 + step * .59;
      blocks.add(x + side * (half - length * .5), y + h, z, length + .15, .65, 2.3, p.dark);
      blocks.add(x + side * (half - length), y + h, z + 1.2, .2, .65, .18, p.trim);
    }
    blocks.add(px, y + high + 1.7, z, 1.24, 4.4, 1.44, p.dark);
    blocks.add(px, y + high + 4, z, .67, 1.45, .67, p.light, true, .77);
  }
  blocks.add(x, y + high + .26, z, width + 5.8, 1.5, 2.64, p.dark);
  blocks.add(x, y + high - .45, z, width + 6, .19, 2.8, p.trim);
  blocks.add(x, y + high + 1.14, z, width + 6.6, .25, 3.4, p.stone);
  for (const side of [-1, 1]) {
    blocks.add(x, y + high + .38, z + 1.5 * side, 2.5, 2.5, .42, p.trim, false, 0, .785);
    blocks.add(x, y + high + .38, z + 1.76 * side, 1.74, 1.74, .22, p.dark, false, 0, .785);
    blocks.add(x, y + high + .38, z + 1.91 * side, .93, .93, .1, p.glow, true, 0, .785);
  }
}
