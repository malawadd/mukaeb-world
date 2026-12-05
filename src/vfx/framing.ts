import { CELL, DIRECTIONS } from '../character/animations/framing';
import { canvasProjection, elevationCos } from './drawing';
import type { Fit, StudySampler } from './sampler';
import type { Vec3 } from './model';

export function measureStudy(sampler: StudySampler, directional = true, includeStage = false): Fit {
  const points: { position: Vec3; radius: number }[] = [];
  for (let frame = 0; frame <= sampler.timeline.frames; frame++) {
    for (const primitive of sampler.sample(frame)) {
      for (const position of primitive.points) points.push({ position, radius: (primitive.width ?? .02) * .6 });
    }
    if (includeStage && frame % 4 === 0) {
      for (const { position: [x, y, z] } of sampler.actors(frame)) {
        points.push({ position: [x, y, z], radius: .96 }, { position: [x, y + 2.5, z], radius: .78 });
      }
    }
  }
  if (includeStage) {
    for (const { position: [x, y, z] } of sampler.props) {
      points.push({ position: [x, y, z], radius: .85 }, { position: [x, y + 1.5, z], radius: .75 });
    }
  }
  if (!points.length) return { center: [0, 0], targetY: 1, worldHeight: 3 };
  const minima = [Infinity, Infinity, Infinity], maxima = [-Infinity, -Infinity, -Infinity];
  for (const { position, radius } of points) {
    for (let i = 0; i < 3; i++) {
      minima[i] = Math.min(minima[i], position[i] - radius);
      maxima[i] = Math.max(maxima[i], position[i] + radius);
    }
  }
  const center = [(minima[0] + maxima[0]) / 2, (minima[2] + maxima[2]) / 2] as const;
  const targetY = (minima[1] + maxima[1]) / 2;
  let extent = .6;
  for (const direction of directional ? DIRECTIONS : [0]) {
    const project = canvasProjection(1, { x: 0, y: targetY * elevationCos }, direction, center);
    for (const { position, radius } of points) {
      const { x, y } = project(position);
      extent = Math.max(extent, Math.abs(x) + radius, Math.abs(y) + radius);
    }
  }
  return { center, targetY, worldHeight: Math.ceil((extent * 2 * CELL / (CELL - 32) + .08) * 100) / 100 };
}

export function atlasProjection(framing: Fit, direction: number) {
  const units = CELL / framing.worldHeight;
  const pivot = { x: CELL / 2, y: CELL / 2 + framing.targetY * elevationCos * units };
  return { units, pivot, at: canvasProjection(units, pivot, direction, framing.center) };
}
