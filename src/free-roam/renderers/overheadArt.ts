import type { FillStyle, Graphics, GraphicsContext } from 'pixi.js';
import { depth, project } from '../../playground/renderers/projection';
import type { Position } from '../sim/types';
import { blendColor } from './artPalette';
import type { ArtTexture } from './artTextures';
import { shade, type CubeArt } from './cubeArt';
import type { Tile } from './groundArt';
import { makeOverheadProjector, type OverheadFace } from './overheadFaces';
import type { makeOverheadMaterials } from './overheadMaterials';

const projectFaces = makeOverheadProjector();
const projectScenery = makeOverheadProjector();

type MaterialFill = Pick<FillStyle, 'texture' | 'matrix' | 'textureSpace'>;
type LandscapePaint = { color: (color: number) => number; contrast: number; fill: (finish: ArtTexture) => MaterialFill | undefined };
type PaintTarget = Graphics | GraphicsContext;
export type OverheadFaceLight = { lift: number; tint: number; shade: number };

const paintInto = (graphics: PaintTarget): OverheadFace => (points, count, color, alpha) => {
  const polygon = new Array<number>(count * 2);
  for (let index = 0; index < polygon.length; index++) polygon[index] = points[index];
  graphics.poly(polygon).fill({ color, alpha });
};

function tintColor(color: number, tint: number) {
  if (tint === 0xffffff) return color;
  const channel = (shift: number) => Math.round((color >> shift & 255) * (tint >> shift & 255) / 255);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export function makeLandscapePaint(light: OverheadFaceLight, materials: ReturnType<typeof makeOverheadMaterials>): LandscapePaint {
  const { lift, tint, shade: contrast } = light;
  const colors = new Map<number, number>();
  return {
    contrast,
    fill: materials.fill,
    color(color) {
      if (!lift && tint === 0xffffff) return color;
      let lit = colors.get(color);
      if (lit === undefined) {
        lit = tintColor(blendColor(color, 0xffffff, lift), tint);
        colors.set(color, lit);
      }
      return lit;
    },
  };
}

export function paintSolid(graphics: Graphics, item: CubeArt) { projectFaces(item, paintInto(graphics)); }

export function sortSolids(boxes: readonly CubeArt[]) {
  return [...boxes].sort((a, b) => depth(a.x, a.z) + a.y * .47 - depth(b.x, b.z) - b.y * .47);
}

export function paintSolids(g: PaintTarget, boxes: readonly CubeArt[], scenery?: LandscapePaint) {
  if (!scenery) {
    const draw = paintInto(g);
    for (const piece of sortSolids(boxes)) projectFaces(piece, draw);
    return;
  }
  let material: MaterialFill | undefined;
  const draw: OverheadFace = (points, count, color, alpha, surface = true) => {
    const polygon = new Array<number>(count * 2);
    for (let index = 0; index < polygon.length; index++) polygon[index] = points[index];
    const tint = scenery.color(color);
    g.poly(polygon).fill(surface && material ? { ...material, color: tint, alpha } : { color: tint, alpha });
  };
  for (const piece of sortSolids(boxes)) {
    const finish = piece.finish;
    material = finish && finish !== 'lamp' ? scenery.fill(finish) : undefined;
    projectScenery(piece, draw, scenery.contrast);
  }
}

export function paintGround(g: PaintTarget, tiles: readonly Tile[], scenery?: LandscapePaint, finish?: ArtTexture) {
  const fill = finish && scenery?.fill(finish);
  function draw(points: Position[], color: number) {
    const corners = points.map((point) => project(point.x, point.y, point.z));
    const tint = scenery?.color(color) ?? color;
    g.poly(corners.flatMap(({ x, y }) => [x, y])).fill(fill ? { ...fill, color: tint } : tint);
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
