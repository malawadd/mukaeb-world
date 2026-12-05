import { Graphics } from 'pixi.js';
import { depth, project } from '../../playground/renderers/projection';
import type { Position } from '../sim/types';
import { shade, type CubeArt } from './cubeArt';
import type { Tile } from './groundArt';
import { makeOverheadProjector, type OverheadFace } from './overheadFaces';

const projectFaces = makeOverheadProjector();

const paintInto = (graphics: Graphics): OverheadFace => (points, count, color, alpha) => {
  const polygon = new Array<number>(count * 2);
  for (let index = 0; index < polygon.length; index++) polygon[index] = points[index];
  graphics.poly(polygon).fill({ color, alpha });
};

export function paintSolid(graphics: Graphics, item: CubeArt) { projectFaces(item, paintInto(graphics)); }

export function sortSolids(boxes: readonly CubeArt[]) {
  return [...boxes].sort((a, b) => depth(a.x, a.z) + a.y * .47 - depth(b.x, b.z) - b.y * .47);
}

export function paintSolids(g: Graphics, boxes: readonly CubeArt[]) {
  const draw = paintInto(g);
  for (const piece of sortSolids(boxes)) projectFaces(piece, draw);
}

export function paintGround(g: Graphics, tiles: readonly Tile[]) {
  function draw(points: Position[], color: number) {
    const corners = points.map((point) => project(point.x, point.y, point.z));
    g.poly(corners.flatMap(({ x, y }) => [x, y])).fill(color);
  }
  for (const { corners, color } of tiles) {
    const spread = Math.max(...corners.map(({ y }) => y)) - Math.min(...corners.map(({ y }) => y));
    if (spread < .075) {
      draw(corners, color);
    } else {
      const [a, b, c, d] = corners;
      draw([a, b, c], shade(color, 1 - Math.min(.16, Math.abs(a.y - b.y) * .06)));
      draw([a, c, d], shade(color, 1 - Math.min(.18, Math.abs(d.y - a.y) * .065)));
    }
  }
}

export function shadeFootprint(graphics: Graphics, at: Position, size: number, alpha: number) {
  const center = project(at.x, at.y + .032, at.z);
  graphics.ellipse(center.x, center.y, size, size * .59).fill({ color: 0x493f35, alpha });
}
