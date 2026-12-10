import type { FillStyle, Graphics, GraphicsContext } from 'pixi.js';
import { overheadElevation } from '../../playground/renderers/actors';
import { depth, project } from '../../playground/renderers/projection';
import type { Position } from '../sim/types';
import { blendColor } from './artPalette';
import type { ArtTexture } from './artTextures';
import { shade, type CubeArt } from './cubeArt';
import type { Tile } from './groundArt';
import { makeOverheadProjector, type OverheadFace } from './overheadFaces';
import type { makeOverheadMaterials } from './overheadMaterials';
import type { PropGroup } from './storybookKit';

const projectFaces = makeOverheadProjector();
const projectScenery = makeOverheadProjector();

type MaterialFill = Pick<FillStyle, 'texture' | 'matrix' | 'textureSpace'>;
type LandscapePaint = { color: (color: number) => number; contrast: number; fill: (finish: ArtTexture) => MaterialFill | undefined };
type PaintTarget = Graphics | GraphicsContext;
export type OverheadFaceLight = { lift: number; tint: number; shade: number };
type GroundFace = { corners: number[]; color: number; depth: number };
const floorFaces = new WeakMap<readonly Tile[], GroundFace[]>();
const groundDepthLift = Math.tan(overheadElevation);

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

function projectedGround(tiles: readonly Tile[]) {
  const saved = floorFaces.get(tiles);
  if (saved) return saved;
  const faces: GroundFace[] = [];
  function add(points: Position[], color: number) {
    const [a, b, c, d] = points.map((point) => project(point.x, point.y, point.z));
    const winding = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (winding >= 0) return;
    const corners = d ? [a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y] : [a.x, a.y, b.x, b.y, c.x, c.y];
    const planeDepth = points.reduce((sum, point) => sum + depth(point.x, point.z) + point.y * groundDepthLift, 0);
    faces.push({ corners, color, depth: planeDepth / points.length });
  }
  for (const { corners, color, terrainShade } of tiles) {
    const [a, b, c, d] = corners;
    const spread = Math.max(a.y, b.y, c.y, d.y) - Math.min(a.y, b.y, c.y, d.y);
    const tone = terrainShade === undefined ? color : shade(color, terrainShade);
    if (spread < .075) add(corners, tone);
    else { add([a, b, c], tone); add([a, c, d], tone); }
  }
  faces.sort((a, b) => a.depth - b.depth);
  floorFaces.set(tiles, faces);
  return faces;
}

export function paintGround(g: PaintTarget, tiles: readonly Tile[], scenery?: LandscapePaint, finish?: ArtTexture) {
  const fill = finish && scenery?.fill(finish);
  for (const { corners, color } of projectedGround(tiles)) {
    const tint = scenery?.color(color) ?? color;
    g.poly(corners).fill(fill ? { ...fill, color: tint } : tint);
  }
}

export function shadeFootprint(graphics: Graphics, at: Position, size: number, alpha: number) {
  const center = project(at.x, at.y + .032, at.z);
  graphics.ellipse(center.x, center.y, size, size * .59).fill({ color: 0x493f35, alpha });
}

export function shadeActor(graphics: Graphics, group: PropGroup) {
  if (group.groundEffect) return;
  const body = group.boxes.find(box => box.h > .35 && box.w * box.d > .22 && box.finish !== 'water' && box.finish !== 'lamp');
  if (!body || body.y - group.y > 1.6) return;
  const radius = Math.max(.62, Math.min(1.4, Math.max(body.w, body.d) * .71));
  shadeFootprint(graphics, { x: body.x, y: group.y, z: body.z }, radius, .28);
}
