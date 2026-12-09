import { Container3D } from '@pixi/3d';
import { placeDistrictArt } from '../districts/districtArt';
import type { DistrictMode } from '../districts/model';
import { getRoamLoad } from '../performance/load';
import type { RoamFrame } from '../sceneTypes';
import { heightAt } from '../sim/terrain';
import type { Player, Zone } from '../sim/types';
import { createDetailStream, perspectiveDetails } from './detailStream';
import type { CubeArt } from './cubeArt';
import { basinCells, cellDecoration, cisternFloor, groundPages, horizonFloor } from './groundArt';
import { placeArt } from './layoutArt';
import type { makeMeshBatches } from './meshBatches';
import type { CameraCoverage } from './orbitCamera';

type MeshFactory = ReturnType<typeof makeMeshBatches>;
type Cluster = { root: Container3D; x: number; y: number; z: number; radius: number; count: number };

function authoredClusters(mode?: DistrictMode) {
  const districts = new Map<string, CubeArt[]>();
  for (const group of [...placeArt('basin', mode), ...placeDistrictArt('basin', mode)]) {
    if (group.roof) continue;
    const key = `${Math.floor(group.x / 24)}:${Math.floor(group.z / 24)}`;
    const boxes = districts.get(key);
    if (boxes) boxes.push(...group.boxes);
    else districts.set(key, [...group.boxes]);
  }
  return districts.values();
}

function bounds(boxes: readonly CubeArt[]) {
  let left = Infinity, right = -Infinity, floor = Infinity, sky = -Infinity, back = Infinity, front = -Infinity;
  for (const { x, y, z, w, h, d } of boxes) {
    const spread = Math.hypot(w, d) * .5;
    left = Math.min(left, x - spread);
    right = Math.max(right, x + spread);
    floor = Math.min(floor, y);
    sky = Math.max(sky, y + h);
    back = Math.min(back, z - spread);
    front = Math.max(front, z + spread);
  }
  return { x: (left + right) * .5, y: (floor + sky) * .5, z: (back + front) * .5,
    radius: Math.hypot(right - left, sky - floor, front - back) * .5 + 1.5 };
}

export function makeMeshTerrain(parent: Container3D, factory: MeshFactory) {
  const outside = new Container3D();
  const inside = new Container3D();
  parent.addChild(outside, inside);
  const stream = createDetailStream();
  const clusters: Cluster[] = [];
  let loadBefore: RoamFrame['load'] | undefined;
  let outsideRelease: (() => void)[] | undefined;
  let insideRelease: (() => void)[] | undefined;
  let indoorBlocks = 0;

  function addCluster(boxes: readonly CubeArt[]) {
    if (!boxes.length) return () => {};
    const root = new Container3D();
    outside.addChild(root);
    const release = factory.staticCubes(root, boxes);
    clusters.push({ root, ...bounds(boxes), count: boxes.length });
    return () => { release(); root.destroy(); };
  }

  function buildOutside(mode?: DistrictMode) {
    const release = [factory.tileMesh(outside, horizonFloor())];
    for (const { tiles, base } of groundPages()) {
      release.push(factory.tileMesh(outside, tiles), addCluster(base));
    }
    for (const boxes of authoredClusters(mode)) release.push(addCluster(boxes));
    return release;
  }

  function buildInside(mode?: DistrictMode) {
    const art = [...placeArt('cistern', mode), ...placeDistrictArt('cistern', mode)].flatMap(({ boxes, roof }) => roof ? [] : boxes);
    indoorBlocks = art.length;
    return [factory.tileMesh(inside, cisternFloor()), factory.staticCubes(inside, art)];
  }

  function visibleClusters(camera: CameraCoverage) {
    const dx = Math.sin(camera.yaw), dz = Math.cos(camera.yaw);
    const level = Math.cos(camera.lookDown), down = Math.sin(camera.lookDown);
    const sine = Math.sin(camera.halfFov), cosine = Math.cos(camera.halfFov);
    let blocks = 0;
    for (const cluster of clusters) {
      const x = cluster.x - camera.position.x, y = cluster.y - camera.position.y, z = cluster.z - camera.position.z;
      const forward = -(x * dx + z * dz) * level - y * down;
      const side = Math.abs(x * dz - z * dx);
      const visible = forward >= -cluster.radius && forward < 342 + cluster.radius
        && sine * forward - cosine * side + cluster.radius >= 0;
      cluster.root.visible = visible;
      if (visible) blocks += cluster.count;
    }
    return blocks;
  }

  function draw(zone: Zone, player: Player, frame: RoamFrame, coverage: CameraCoverage, mode?: DistrictMode) {
    const outdoors = zone === 'basin';
    outside.visible = outdoors;
    inside.visible = !outdoors;
    if (!outdoors) {
      insideRelease ??= buildInside(mode);
      return { cells: 1, blocks: indoorBlocks, builds: 0, evictions: 0,
        residentCells: outsideRelease ? basinCells.length + 1 : 1, residentDetailCells: stream.residentCells };
    }
    outsideRelease ??= buildOutside(mode);
    const outdoorBlocks = visibleClusters(coverage);
    if (loadBefore !== frame.load) {
      stream.clear();
      loadBefore = frame.load;
    }
    const air = Math.max(0, player.y - heightAt(zone, player.x, player.z));
    const requests = perspectiveDetails(player, air, frame.experimental ?? 0, coverage);
    const stress = getRoamLoad(frame.load).blocksByCell;
    const detail = stream.update(requests, frame.elapsed, (cell) => {
      const boxes = cellDecoration(cell, stress.get(cell.key) ?? [], true);
      const remove = factory.staticCubes(outside, boxes, true);
      return { boxes: boxes.length, setOpacity: (value) => remove.opacity(value), destroy: remove };
    }, frame.reducedMotion);
    return {
      cells: detail.visibleCells, blocks: detail.blocks + outdoorBlocks,
      builds: detail.builds, evictions: detail.evictions, residentCells: basinCells.length + (insideRelease ? 1 : 0),
      residentDetailCells: detail.residentCells,
    };
  }

  return {
    draw,
    destroy() {
      stream.clear();
      outsideRelease?.forEach((remove) => remove());
      insideRelease?.forEach((remove) => remove());
      outside.destroy();
      inside.destroy();
    },
  };
}
