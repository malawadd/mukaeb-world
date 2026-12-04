import { Graphics } from 'pixi.js';
import { cameraYaw, overheadElevation } from './actors';
import type { Stone } from './landscape';

const cosine = Math.cos(cameraYaw);
const sine = Math.sin(cameraYaw);
const tilt = Math.sin(overheadElevation);
const vertical = Math.cos(overheadElevation);

export function project(x: number, y: number, z: number) {
  return { x: x * cosine - z * sine, y: (x * sine + z * cosine) * tilt - y * vertical };
}

export function depth(x: number, z: number) {
  return x * sine + z * cosine;
}

function shade(color: number, value: number) {
  const mix = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * value));
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

type Vertex = [number, number, number];
function face(graphics: Graphics, vertices: Vertex[], color: number, alpha = 1) {
  const flat = vertices.flatMap(([x, y, z]) => {
    const point = project(x, y, z);
    return [point.x, point.y];
  });
  graphics.poly(flat).fill({ color, alpha });
}

export function markerRect(
  graphics: Graphics, x: number, z: number, w: number, d: number,
  color: number, angle = 0, alpha = 1, y = 0,
) {
  face(graphics, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
    .map(([u, v]) => [x + u * Math.cos(angle) - v * Math.sin(angle), y, z + u * Math.sin(angle) + v * Math.cos(angle)]), color, alpha);
}

export function paintStone(graphics: Graphics, box: Stone) {
  const { x, y, z, w, h, d, color } = box;
  const left = x - w / 2, right = x + w / 2, front = z + d / 2, back = z - d / 2, top = y + h;
  face(graphics, [[right, y, back], [right, y, front], [right, top, front], [right, top, back]], shade(color, .77));
  face(graphics, [[left, y, front], [left, top, front], [right, top, front], [right, y, front]], shade(color, .91));
  face(graphics, [[left, top, back], [left, top, front], [right, top, front], [right, top, back]], shade(color, 1.08));
}

export function paintCube(graphics: Graphics, center: { x: number; y: number; z: number; angle: number }) {
  graphics.clear();
  const color = [0xd58b24, 0xf9b53b, 0xeea334, 0xd68723];
  const vertices = [[-.30, -.30], [.30, -.30], [.30, .30], [-.30, .30]].map(([u, v]) => ({
    x: center.x + u * Math.cos(center.angle) + v * Math.sin(center.angle),
    z: center.z - u * Math.sin(center.angle) + v * Math.cos(center.angle),
  }));
  const edge = .30;
  const point = project(center.x, center.y, center.z);
  for (const [spread, alpha] of [[1.16, .065], [.91, .09], [.69, .12], [.48, .2]]) {
    graphics.circle(point.x, point.y, spread).fill({ color: 0xffc762, alpha });
  }
  for (let i = 0; i < 4; i++) {
    const a = vertices[i], b = vertices[(i + 1) % 4];
    if (project(b.x - a.x, 0, b.z - a.z).x > 0) continue;
    face(graphics, [[a.x, center.y - edge, a.z], [b.x, center.y - edge, b.z],
      [b.x, center.y + edge, b.z], [a.x, center.y + edge, a.z]], color[i]);
    const centerX = (a.x + b.x) / 2, centerZ = (a.z + b.z) / 2;
    const dx = (b.x - a.x) * .23, dz = (b.z - a.z) * .23;
    face(graphics, [[centerX, center.y - .19, centerZ], [centerX + dx, center.y, centerZ + dz],
      [centerX, center.y + .19, centerZ], [centerX - dx, center.y, centerZ - dz]], 0xffe4a0);
  }
  face(graphics, vertices.map(({ x, z }) => [x, center.y + edge, z]), 0xffdf83);
  face(graphics, vertices.map(({ x, z }) => [(x + center.x) / 2, center.y + edge, (z + center.z) / 2]), 0xfff3bc);
}

export function groundOval(graphics: Graphics, x: number, z: number, radius: number, color: number, alpha: number, line = false) {
  const center = project(x, 0, z);
  graphics.ellipse(center.x, center.y, radius, radius * tilt);
  if (line) graphics.stroke({ color, width: .025, alpha });
  else graphics.fill({ color, alpha });
}

export function diamond(graphics: Graphics, x: number, y: number, z: number, size: number, color: number, outline = false) {
  const point = project(x, y, z);
  graphics.poly([point.x, point.y - size, point.x + size * .73, point.y, point.x, point.y + size, point.x - size * .73, point.y]);
  if (outline) graphics.stroke({ color, width: .05 });
  else graphics.fill(color);
}
