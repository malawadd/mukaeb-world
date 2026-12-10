import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { castShade } from '../../playground/renderers/castShade';
import { depth, project } from '../../playground/renderers/projection';
import { placeDistrictArt } from '../districts/districtArt';
import type { DistrictMode } from '../districts/model';
import { getRoamLoad } from '../performance/load';
import type { RoamFrame } from '../sceneTypes';
import { groundHeight } from '../sim/terrain';
import type { Position, Zone } from '../sim/types';
import type { PropGroup } from './storybookKit';
import type { CubeArt } from './cubeArt';
import { createDetailStream, overheadDetails } from './detailStream';
import { basinCells, cellDecoration, cisternFloor, groundPages, horizonFloor } from './groundArt';
import { placeArt } from './layoutArt';
import { makeLandscapePaint, paintGround, paintSolids, type OverheadFaceLight } from './overheadArt';
import type { makeOverheadMaterials } from './overheadMaterials';

type Painter = ReturnType<typeof makeLandscapePaint>;
type Artwork = { art: Graphics; paint: (art: GraphicsContext, painter: Painter) => void };
type Authored = { artwork: Artwork; minX: number; minY: number; maxX: number; maxY: number; count: number;
  cutaway?: NonNullable<PropGroup['cutaway']> & { x: number; z: number } };
type Grounds = { floors: Container; pads: Container; authored: Authored[]; backdrop?: Artwork; lighting?: string };
type Page = { center: { x: number; y: number }; floor: Artwork; rocks: Artwork; count: number };
type LightingPass = {
  zone: Zone; revision: string; painter: Painter; floor: number; place: number; places: Artwork[];
  prepared: { artwork: Artwork; context: GraphicsContext }[];
};
const revisionOf = ({ lift, tint, shade }: OverheadFaceLight) => `${lift}/${tint}/${shade}`;

function sublayers(ground: Container, groundDetails: Container): Grounds {
  const floors = new Container({ sortableChildren: true });
  const pads = new Container();
  ground.addChild(floors);
  groundDetails.addChild(pads);
  return { floors, pads, authored: [] };
}

function setVisible(set: Grounds, visible: boolean) {
  set.floors.visible = visible;
  set.pads.visible = visible;
  for (const { artwork } of set.authored) artwork.art.visible = visible;
}

export function makeOverheadTerrain(ground: Container, groundDetails: Container, objects: Container,
  materials: ReturnType<typeof makeOverheadMaterials>, prepare: (context: GraphicsContext) => void) {
  const outside = sublayers(ground, groundDetails);
  const inside = sublayers(ground, groundDetails);
  const stream = createDetailStream();
  const pages: Page[] = [];
  let pass: LightingPass | undefined;
  const retired: GraphicsContext[] = [];
  let loadBefore: RoamFrame['load'] | undefined;
  let zoneBefore: Zone | undefined;
  let outsideAuthored: number | undefined;
  let insideAuthored: number | undefined;
  let casters: CubeArt[] = [];
  let sunlightDirection: readonly [number, number, number] | undefined;
  let shadows: Graphics | undefined;

  function makeArt(painter: Painter, paint: Artwork['paint']): Artwork {
    const context = new GraphicsContext();
    paint(context, painter);
    return { art: new Graphics(context), paint };
  }

  function discardPass() {
    if (!pass) return;
    for (const { context } of pass.prepared) retired.push(context);
    pass = undefined;
  }

  function stageLighting(zone: Zone, set: Grounds, light: OverheadFaceLight, revision: string) {
    for (const context of retired.splice(0, 12)) context.destroy();
    if (pass && (pass.revision !== revision || pass.zone !== zone)) discardPass();
    if (set.lighting === revision) return true;
    const work = pass ??= {
      zone, revision, painter: makeLandscapePaint(light, materials), floor: 0, place: 0, prepared: [],
      places: [set.backdrop!, ...set.authored.map(({ artwork }) => artwork)],
    };
    function stage(artwork: Artwork) {
      const context = new GraphicsContext();
      artwork.paint(context, work.painter);
      work.prepared.push({ artwork, context });
      if (artwork.art.renderable) prepare(context);
    }
    const floorCount = zone === 'basin' ? pages.length : 0;
    if (work.floor < floorCount) {
      const page = pages[work.floor++];
      stage(page.floor);
      stage(page.rocks);
    }
    const through = Math.min(work.place + 6, work.places.length);
    for (; work.place < through; work.place++) stage(work.places[work.place]);
    if (work.floor !== floorCount || work.place !== work.places.length) return false;
    for (const { artwork: { art }, context } of work.prepared) {
      retired.push(art.context);
      art.context = context;
    }
    set.lighting = revision;
    pass = undefined;
    return true;
  }

  function authored(zone: Zone, set: Grounds, painter: Painter, mode?: DistrictMode) {
    const groups = [...placeArt(zone, mode), ...placeDistrictArt(zone, mode)].filter(({ roof }) => !roof);
    for (const group of groups) {
      const onGround = (piece: (typeof group.boxes)[number]) => !group.cutaway && piece.h <= .13
        && piece.y < group.y + .18 && piece.y <= groundHeight(piece.x, piece.z) + .2;
      const floor = group.boxes.filter(onGround);
      const above = group.boxes.filter((piece) => !onGround(piece));
      if (above.length) {
        const artwork = makeArt(painter, (g, colors) => paintSolids(g, above, colors));
        const { art } = artwork;
        art.zIndex = depth(group.x, group.z) + group.y * .38;
        // Put the structures in the same sort layer as characters and carts.
        objects.addChild(art);
        const { minX, minY, maxX, maxY } = art.getLocalBounds();
        const cutaway = group.cutaway ? { ...group.cutaway, x: group.x, z: group.z } : undefined;
        set.authored.push({ artwork, minX, minY, maxX, maxY, count: above.length, cutaway });
      }
      if (floor.length) {
        const artwork = makeArt(painter, (g, colors) => paintSolids(g, floor, colors));
        set.pads.addChild(artwork.art);
        const { minX, minY, maxX, maxY } = artwork.art.getLocalBounds();
        set.authored.push({ artwork, minX, minY, maxX, maxY, count: floor.length });
      }
    }
    if (zone === 'basin') casters = groups.flatMap(group => group.boxes);
    return groups.reduce((total, group) => total + group.boxes.length, 0);
  }

  function openOutside(painter: Painter, mode?: DistrictMode) {
    const horizon = horizonFloor();
    outside.backdrop = makeArt(painter, (g, colors) => paintGround(g, horizon, colors));
    outside.backdrop.art.zIndex = -10_000;
    outside.floors.addChild(outside.backdrop.art);
    for (const { x, z, tiles, base } of groundPages()) {
      const floor = makeArt(painter, (g, colors) => paintGround(g, tiles, colors, 'sand'));
      const rocks = makeArt(painter, (g, colors) => paintSolids(g, base, colors));
      floor.art.zIndex = depth(x, z);
      outside.floors.addChild(floor.art);
      outside.pads.addChild(rocks.art);
      pages.push({ center: project(x, groundHeight(x, z) * .6, z), floor, rocks, count: base.length });
    }
    return authored('basin', outside, painter, mode);
  }

  function openInside(painter: Painter, mode?: DistrictMode) {
    const tiles = cisternFloor();
    inside.backdrop = makeArt(painter, (g, colors) => paintGround(g, tiles, colors, 'brick'));
    inside.floors.addChild(inside.backdrop.art);
    return authored('cistern', inside, painter, mode);
  }

  function authoredVisible(set: Grounds, center: { x: number; y: number }, extentX: number, extentY: number, player: Position) {
    let blocks = 0;
    for (const { artwork, minX, minY, maxX, maxY, count, cutaway } of set.authored) {
      const visible = minX < center.x + extentX + 2 && maxX > center.x - extentX - 2
        && minY < center.y + extentY + 2 && maxY > center.y - extentY - 2;
      artwork.art.renderable = visible;
      if (cutaway && visible) {
        const underneath = player.y + 1 < cutaway.bottom && Math.abs(player.x - cutaway.x) < cutaway.width / 2 + 1.1
          && Math.abs(player.z - cutaway.z) < cutaway.depth / 2 + 1.1;
        artwork.art.alpha = underneath ? .27 : 1;
      }
      if (visible) blocks += count;
    }
    return blocks;
  }

  function draw(zone: Zone, x: number, z: number, air: number, center: { x: number; y: number }, extentX: number, extentY: number,
    frame: RoamFrame, light: OverheadFaceLight, player: Position, mode?: DistrictMode) {
    const outdoors = zone === 'basin';
    const set = outdoors ? outside : inside;
    const revision = revisionOf(light);
    if (zone !== zoneBefore) {
      if (set.lighting === undefined) {
        const painter = makeLandscapePaint(light, materials);
        if (outdoors) outsideAuthored = openOutside(painter, mode);
        else insideAuthored = openInside(painter, mode);
        set.lighting = revision;
      }
      setVisible(outside, outdoors);
      setVisible(inside, !outdoors);
      zoneBefore = zone;
    }
    const floorCount = (outsideAuthored === undefined ? 0 : basinCells.length) + (insideAuthored === undefined ? 0 : 1);
    const staticBlocks = authoredVisible(set, center, extentX, extentY, player);
    if (!outdoors) return { cells: 1, blocks: staticBlocks, builds: 0, evictions: 0,
      residentCells: floorCount, residentDetailCells: stream.residentCells, environmentReady: stageLighting(zone, set, light, revision) };
    if (loadBefore !== frame.load) {
      stream.clear();
      loadBefore = frame.load;
    }
    let baseCount = 0;
    for (const page of pages) {
      const visible = Math.abs(page.center.x - center.x) < extentX + 68
        && Math.abs(page.center.y - center.y) < extentY + 67;
      page.floor.art.renderable = page.rocks.art.renderable = visible;
      if (visible) baseCount += page.count;
    }
    const environmentReady = stageLighting(zone, set, light, revision);
    const requested = overheadDetails({ x, z }, air, frame.experimental ?? 0, (cell) => {
      const point = project(cell.x, groundHeight(cell.x, cell.z), cell.z);
      return Math.abs(point.x - center.x) < extentX + 22 && Math.abs(point.y - center.y) < extentY + 27;
    });
    const stress = getRoamLoad(frame.load).blocksByCell;
    const detail = stream.update(requested, frame.elapsed, (cell) => {
      const art = new Graphics();
      const boxes = cellDecoration(cell, stress.get(cell.key) ?? [], true);
      paintSolids(art, boxes);
      outside.pads.addChild(art);
      return { boxes: boxes.length, setOpacity: (amount) => { art.alpha = amount; art.visible = amount > 0; }, destroy: () => art.destroy() };
    }, frame.reducedMotion);
    return { cells: detail.visibleCells, blocks: detail.blocks + baseCount + staticBlocks, builds: detail.builds,
      evictions: detail.evictions, residentCells: floorCount, residentDetailCells: detail.residentCells, environmentReady };
  }

  return {
    draw,
    sunlight(direction: readonly [number, number, number]) {
      if (sunlightDirection === direction) return;
      sunlightDirection = direction;
      shadows?.destroy();
      const [x, y, z] = direction;
      shadows = castShade(casters, { x, y, z }, groundHeight);
      outside.pads.addChild(shadows);
    },
    destroy() {
      stream.clear();
      discardPass();
      for (const context of retired) context.destroy();
      for (const set of [outside, inside]) {
        for (const { artwork: { art } } of set.authored) if (art.parent === objects) art.destroy({ context: true });
        for (const layer of [set.floors, set.pads]) layer.destroy({ children: true, context: true });
      }
    },
  };
}
