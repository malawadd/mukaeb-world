import type { Graphics } from 'pixi.js';
import { CAMERA_ELEVATION } from '../character/animations/framing';
import { canvasLight, illuminate, type Stamp } from './light';
import type { Primitive, Vec3 } from './model';

export const elevationCos = Math.cos(CAMERA_ELEVATION);
export type Project = (point: Vec3) => { x: number; y: number };

export function canvasProjection(units: number, pivot: { x: number; y: number }, direction: number,
  center: readonly [number, number], elevation = CAMERA_ELEVATION): Project {
  const angle = direction * Math.PI / 4, cos = Math.cos(angle), sin = Math.sin(angle);
  const vertical = Math.cos(elevation), depth = Math.sin(elevation);
  return ([x, y, z]) => {
    const dx = x - center[0], dz = z - center[1];
    return {
      x: pivot.x + (dx * cos + dz * sin) * units,
      y: pivot.y + ((dz * cos - dx * sin) * depth - y * vertical) * units,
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
  const { color, phase } = primitive;
  const ground = primitive.layer === 'ground';
  const rim = alpha > .36 && (filled ? Math.abs(area) > units * units * .014 : width > units * .028);
  return { points, width, alpha, color, filled, phase, ground, rim };
}

function artwork(primitives: readonly Primitive[], at: Project, units: number, stamp?: Stamp) {
  const marks = primitives.filter(p => p.points.length).map(p => project(p, at, units));
  if (stamp) illuminate(marks, units, stamp);
  return marks;
}

const outline = 0x321e38;

function trace(layer: Graphics, points: { x: number; y: number }[]) {
  layer.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) layer.lineTo(points[i].x, points[i].y);
}

export function drawPixiEffects(layer: Graphics, primitives: readonly Primitive[], at: Project, units: number, stamp?: Stamp) {
  for (const { points, width, alpha, color, filled, rim } of artwork(primitives, at, units, stamp)) {
    trace(layer, points);
    if (filled) layer.closePath();
    if (rim) {
      layer.stroke({ color: outline, alpha: alpha * .41, width: (filled ? 0 : width) + units * .024, cap: 'round', join: 'round' });
      if (!filled) trace(layer, points);
    }
    if (filled) layer.fill({ color, alpha });
    else {
      layer.stroke({ color, alpha, width, cap: 'round', join: 'round' });
      layer.circle(points[0].x, points[0].y, width / 2).fill({ color, alpha });
    }
  }
}

export function drawCanvasEffects(ctx: CanvasRenderingContext2D, primitives: readonly Primitive[], at: Project, units: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const light = canvasLight(ctx);
  const flares: Parameters<Stamp>[] = [];
  const marks = artwork(primitives, at, units, (...stamp) => {
    if (stamp[0] === 'flare') flares.push(stamp);
    else light(...stamp);
  });
  for (const { points, width, alpha, color, filled, rim } of marks) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach(({ x, y }) => ctx.lineTo(x, y));
    if (filled) ctx.closePath();
    if (rim) {
      ctx.strokeStyle = '#321e38';
      ctx.lineWidth = (filled ? 0 : width) + units * .024;
      ctx.globalAlpha = alpha * .41;
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ctx.strokeStyle = `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
    ctx.lineWidth = width;
    if (filled) {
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
  for (const flare of flares) light(...flare);
  ctx.globalAlpha = 1;
}
