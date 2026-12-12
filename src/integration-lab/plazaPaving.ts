import { CanvasSource, Texture } from 'pixi.js';
import { Geometry3D, Mesh3D, PhongMaterial, type Container3D } from '@pixi/3d';
import { makeArtCanvas } from '../free-roam/renderers/artTextures';
import type { CubeArt } from '../free-roam/renderers/cubeArt';
import type { Stone } from '../playground/renderers/landscape';

// Paving, woven borders, paving stones and crests used to compete for the same
// depth samples. Paint all inlays in elevation order before projecting the street.
export function paintPaving(ctx: CanvasRenderingContext2D, floor: Stone, pieces: readonly CubeArt[], density: number) {
  const { x, z, w, d } = floor;
  const ox = w / 2 - x, oz = d / 2 - z;
  ctx.fillStyle = '#' + floor.color.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const piece of [...pieces].sort((a, b) => (a.y + a.h) - (b.y + b.h))) {
    const { x, z, w, d, color, yaw = 0, alpha = 1 } = piece;
    const cos = density * Math.cos(yaw), sin = density * Math.sin(yaw);
    ctx.setTransform(cos, -sin, sin, cos, (x + ox) * density, (z + oz) * density);
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.globalAlpha = alpha;
    ctx.fillRect(-w / 2, -d / 2, w, d);
  }
  ctx.resetTransform();
  ctx.globalAlpha = 1;
  const sand = makeArtCanvas('sand', 'sunlit');
  const pattern = sand && ctx.createPattern(sand, 'repeat');
  if (pattern) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }
}

export function plazaPaving(world: Container3D, floor: Stone, pieces: readonly CubeArt[], detailed: boolean) {
  const canvas = document.createElement('canvas');
  const density = detailed ? 28 : 18;
  canvas.width = Math.round(floor.w * density);
  canvas.height = Math.round(floor.d * density);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Market paving needs a drawing surface.');
  paintPaving(ctx, floor, pieces, density);
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true,
    mipmapFilter: 'linear', maxAnisotropy: detailed ? 4 : 1 });
  const texture = new Texture({ source });
  const material = new PhongMaterial({ baseColorTexture: texture, specularStrength: 0 });
  const { x, z, w, d } = floor;
  const l = x - w / 2, r = x + w / 2, n = z - d / 2, s = z + d / 2, y = floor.y + floor.h + .024;
  const geometry = new Geometry3D({
    positions: new Float32Array([l,y,n, l,y,s, r,y,s, l,y,n, r,y,s, r,y,n]),
    normals: new Float32Array([0,1,0, 0,1,0, 0,1,0, 0,1,0, 0,1,0, 0,1,0]),
    uvs: new Float32Array([0,0, 0,1, 1,1, 0,0, 1,1, 1,0]),
  });
  const mesh = new Mesh3D({ geometry, material, castShadow: false });
  world.addChild(mesh);
  return () => {
    mesh.destroy();
    geometry.destroy();
    material.destroy();
    texture.destroy(true);
  };
}
