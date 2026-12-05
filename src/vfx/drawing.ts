import type { Graphics } from 'pixi.js';
import { CAMERA_ELEVATION } from '../character/animations/framing';
import type { Primitive, Vec3 } from './model';

export const elevationCos = Math.cos(CAMERA_ELEVATION);
export const elevationSin = Math.sin(CAMERA_ELEVATION);
export type Project = (point: Vec3) => { x: number; y: number };

export function canvasProjection(units: number, pivot: { x: number; y: number }, direction: number, center: readonly [number, number]): Project {
  const angle = direction * Math.PI / 4, cos = Math.cos(angle), sin = Math.sin(angle);
  return ([x, y, z]) => {
    const dx = x - center[0], dz = z - center[1];
    return {
      x: pivot.x + (dx * cos + dz * sin) * units,
      y: pivot.y + ((dz * cos - dx * sin) * elevationSin - y * elevationCos) * units,
    };
  };
}

function project(primitive: Primitive, at: Project, units: number) {
  const points = primitive.points.map(at);
  const width = Math.max(.7, (primitive.width ?? .023) * units);
  const alpha = primitive.alpha ?? 1;
  const area = points.reduce((sum, { x, y }, index) => {
    const next = points[(index + 1) % points.length];
    return sum + x * next.y - y * next.x;
  }, 0);
  const filled = primitive.fill && Math.abs(area) > .18;
  return { points, width, alpha, color: primitive.color, filled };
}

export function drawPixiEffects(layer: Graphics, primitives: readonly Primitive[], at: Project, units: number) {
  for (const primitive of primitives) {
    if (!primitive.points.length) continue;
    const { points, width, alpha, color, filled } = project(primitive, at, units);
    layer.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach(({ x, y }) => layer.lineTo(x, y));
    if (filled) layer.closePath().fill({ color, alpha });
    else {
      layer.stroke({ color, alpha, width, cap: 'round', join: 'round' });
      layer.circle(points[0].x, points[0].y, width / 2).fill({ color, alpha });
    }
  }
}

export function drawCanvasEffects(ctx: CanvasRenderingContext2D, primitives: readonly Primitive[], at: Project, units: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const primitive of primitives) {
    if (!primitive.points.length) continue;
    const { points, width, alpha, color, filled } = project(primitive, at, units);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach(({ x, y }) => ctx.lineTo(x, y));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ctx.strokeStyle = `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
    ctx.lineWidth = width;
    if (filled) {
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.stroke();
      if (points.every(({ x, y }) => Math.hypot(x - points[0].x, y - points[0].y) < .15)) {
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, width / 2, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}
