import { Container, Graphics } from 'pixi.js';
import { depth, project } from '../../playground/renderers/projection';
import { getRoamLoad } from '../performance/load';
import type { RoamFrame } from '../sceneTypes';
import { groundHeight } from '../sim/terrain';
import type { Zone } from '../sim/types';
import { createDetailStream, overheadDetails } from './detailStream';
import { basinCells, cellDecoration, cisternFloor, groundPages, horizonFloor } from './groundArt';
import { placeArt } from './layoutArt';
import { paintGround, paintSolids } from './overheadArt';

type Authored = { art: Graphics; minX: number; minY: number; maxX: number; maxY: number; count: number };
type Grounds = { floors: Container; pads: Container; solids: Container; authored: Authored[] };

function sublayers(ground: Container, groundDetails: Container, objects: Container): Grounds {
  const floors = new Container({ sortableChildren: true });
  const pads = new Container();
  const solids = new Container({ sortableChildren: true });
  ground.addChild(floors);
  groundDetails.addChild(pads);
  objects.addChild(solids);
  return { floors, pads, solids, authored: [] };
}

function setVisible(set: Grounds, visible: boolean) {
  set.floors.visible = visible;
  set.pads.visible = visible;
  set.solids.visible = visible;
  for (const { art } of set.authored) art.visible = visible;
}

export function makeOverheadTerrain(ground: Container, groundDetails: Container, objects: Container) {
  const outside = sublayers(ground, groundDetails, objects);
  const inside = sublayers(ground, groundDetails, objects);
  const stream = createDetailStream();
  const pages: { center: { x: number; y: number }; floor: Graphics; rocks: Graphics; count: number }[] = [];
  let loadBefore: RoamFrame['load'] | undefined;
  let zoneBefore: Zone | undefined;
  let outsideAuthored: number | undefined;
  let insideAuthored: number | undefined;

  function authored(zone: Zone, set: Grounds) {
    const groups = placeArt(zone).filter(({ roof }) => !roof);
    for (const group of groups) {
      const onGround = (piece: (typeof group.boxes)[number]) => piece.h <= .13 && piece.y < group.y + .18;
      const floor = group.boxes.filter(onGround);
      const above = group.boxes.filter((piece) => !onGround(piece));
      if (above.length) {
        const art = new Graphics();
        art.zIndex = depth(group.x, group.z) + group.y * .38;
        paintSolids(art, above);
        // Put the structures in the same sort layer as characters and carts.
        objects.addChild(art);
        const { minX, minY, maxX, maxY } = art.getLocalBounds();
        set.authored.push({ art, minX, minY, maxX, maxY, count: above.length });
      }
      if (floor.length) {
        const pad = new Graphics();
        paintSolids(pad, floor);
        set.pads.addChild(pad);
        const { minX, minY, maxX, maxY } = pad.getLocalBounds();
        set.authored.push({ art: pad, minX, minY, maxX, maxY, count: floor.length });
      }
    }
    return groups.reduce((total, group) => total + group.boxes.length, 0);
  }

  function openOutside() {
    const horizon = new Graphics();
    horizon.zIndex = -10_000;
    paintGround(horizon, horizonFloor());
    outside.floors.addChild(horizon);
    for (const { x, z, tiles, base } of groundPages()) {
      const rocks = new Graphics(), floor = new Graphics();
      floor.zIndex = depth(x, z);
      paintGround(floor, tiles);
      paintSolids(rocks, base);
      outside.floors.addChild(floor);
      outside.pads.addChild(rocks);
      pages.push({ center: project(x, groundHeight(x, z) * .6, z), floor, rocks, count: base.length });
    }
    return authored('basin', outside);
  }

  function openInside() {
    const floor = new Graphics();
    paintGround(floor, cisternFloor());
    inside.floors.addChild(floor);
    return authored('cistern', inside);
  }

  function authoredVisible(set: Grounds, center: { x: number; y: number }, extentX: number, extentY: number) {
    let blocks = 0;
    for (const { art, minX, minY, maxX, maxY, count } of set.authored) {
      const visible = minX < center.x + extentX + 2 && maxX > center.x - extentX - 2
        && minY < center.y + extentY + 2 && maxY > center.y - extentY - 2;
      art.renderable = visible;
      if (visible) blocks += count;
    }
    return blocks;
  }

  function draw(zone: Zone, x: number, z: number, air: number, center: { x: number; y: number }, extentX: number, extentY: number, frame: RoamFrame) {
    const outdoors = zone === 'basin';
    if (zone !== zoneBefore) {
      if (outdoors) outsideAuthored ??= openOutside();
      else insideAuthored ??= openInside();
      setVisible(outside, outdoors);
      setVisible(inside, !outdoors);
      zoneBefore = zone;
    }
    const floorCount = (outsideAuthored === undefined ? 0 : basinCells.length) + (insideAuthored === undefined ? 0 : 1);
    const staticBlocks = authoredVisible(outdoors ? outside : inside, center, extentX, extentY);
    if (!outdoors) return { cells: 1, blocks: staticBlocks, builds: 0, evictions: 0,
      residentCells: floorCount, residentDetailCells: stream.residentCells };
    if (loadBefore !== frame.load) {
      stream.clear();
      loadBefore = frame.load;
    }
    let baseCount = 0;
    for (const page of pages) {
      page.floor.renderable = page.rocks.renderable = Math.abs(page.center.x - center.x) < extentX + 68
        && Math.abs(page.center.y - center.y) < extentY + 67;
      if (page.floor.renderable) baseCount += page.count;
    }
    const requested = overheadDetails({ x, z }, air, frame.experimental ?? 0, (cell) => {
      const point = project(cell.x, groundHeight(cell.x, cell.z), cell.z);
      return Math.abs(point.x - center.x) < extentX + 22 && Math.abs(point.y - center.y) < extentY + 27;
    });
    const stress = getRoamLoad(frame.load).blocksByCell;
    const detail = stream.update(requested, frame.elapsed, (cell) => {
      const art = new Graphics();
      const boxes = cellDecoration(cell, stress.get(cell.key) ?? [], true);
      paintSolids(art, boxes);
      outside.solids.addChild(art);
      return { boxes: boxes.length, setOpacity: (amount) => { art.alpha = amount; art.visible = amount > 0; }, destroy: () => art.destroy() };
    }, frame.reducedMotion);
    return { cells: detail.visibleCells, blocks: detail.blocks + baseCount + staticBlocks, builds: detail.builds,
      evictions: detail.evictions, residentCells: floorCount, residentDetailCells: detail.residentCells };
  }

  return {
    draw,
    destroy() {
      stream.clear();
      for (const set of [outside, inside]) {
        for (const { art } of set.authored) if (art.parent === objects) art.destroy();
        for (const layer of [set.floors, set.pads, set.solids]) layer.destroy({ children: true });
      }
    },
  };
}
