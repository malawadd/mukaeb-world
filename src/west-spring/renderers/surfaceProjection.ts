import { Graphics } from 'pixi.js';
import { shade } from '../../free-roam/renderers/cubeArt';
import { depth, project } from '../../playground/renderers/projection';
import { diffuseSolar, surfaceFaces, type SurfaceArt } from './surfaceArt';

export function projectSurface(surface: SurfaceArt) {
  const faces: { points: number[]; order: number; color: number }[] = [];
  for (const { corners, normal, color } of surfaceFaces(surface)) {
    const [a, b, c] = corners.map(({ x, y, z }) => project(x, y, z));
    const winding = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(winding) < 1e-6 || (!surface.doubleSided && winding > 0)) continue;
    const facing = diffuseSolar(normal) * (winding > 0 ? -1 : 1);
    const intensity = surface.doubleSided ? .84 + Math.abs(facing) * .23 : .77 + Math.max(0, facing) * .34;
    const order = corners.reduce((sum, { x, y, z }) => sum + depth(x, z) + y * .49, 0) / corners.length;
    faces.push({ points: [a.x, a.y, b.x, b.y, c.x, c.y], order, color: shade(color, intensity) });
  }
  if (!faces.length) return;
  faces.sort((a, b) => a.order - b.order);
  const art = new Graphics();
  for (const { points, color } of faces) art.poly(points).fill(color);
  const anchor = surface.sortAt;
  art.zIndex = anchor ? depth(anchor.x, anchor.z) + anchor.y * .49 : faces[Math.floor(faces.length * .5)].order;
  return art;
}
