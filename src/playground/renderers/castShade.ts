import { AlphaFilter, Graphics } from 'pixi.js';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import { project } from './projection';

type Sun = { x: number; y: number; z: number };

// Draw once per scene. Compositing the silhouettes together prevents a pile of
// overlapping masonry blocks from casting a much darker shadow than a single roof.
export function castShade(boxes: readonly CubeArt[], sun: Sun, heightAt: (x: number, z: number) => number) {
  const shade = new Graphics();
  const opacity = new AlphaFilter({ alpha: .26, resolution: 'inherit', antialias: 'inherit' });
  shade.filters = [opacity];
  shade.once('destroyed', () => opacity.destroy());
  const dx = -sun.x / sun.y, dz = -sun.z / sun.y;
  for (const { x, y, z, w, h, d, yaw = 0, finish, alpha = 1 } of boxes) {
    if (finish === 'lamp' || finish === 'water' || alpha < .65 || w * d < .09) continue;
    const ground = heightAt(x, z);
    const bottom = Math.max(0, y - ground);
    const top = y + h - ground;
    if (top < .25 || top > 14) continue;

    // In the block's local axes the silhouette runs from three up-sun corners
    // at its base to the opposite three corners at the top.
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const u = (dx * cos - dz * sin < 0 ? -w : w) * .5;
    const v = (dx * sin + dz * cos < 0 ? -d : d) * .5;
    const points: number[] = [];
    function corner(a: number, b: number, height: number) {
      const px = x + a * cos + b * sin + dx * height;
      const pz = z + b * cos - a * sin + dz * height;
      const point = project(px, ground, pz);
      points.push(point.x, point.y);
    }
    corner(-u, v, bottom);
    corner(-u, -v, bottom);
    corner(u, -v, bottom);
    corner(u, -v, top);
    corner(u, v, top);
    corner(-u, v, top);
    shade.poly(points).fill(0x302543);
  }
  return shade;
}
