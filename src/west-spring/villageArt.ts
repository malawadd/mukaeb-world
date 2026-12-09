import { box, placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { SpringWorld } from './simulation';
import { springHeightAt } from './terrain';
import { freightArrived, freightPose, villageShift, villageStations, type VillageStop } from './village';

const cedar = 0x754934, reed = 0xc6a267, jade = 0x358483, copper = 0xae6648;
const workerColors: Record<VillageStop, number> = { weaver: copper, guest: 0x4b7090, market: jade };

function crate(color = 0xc69850) {
  return [box(0, .61, .77, .70, .42, .61, cedar), box(0, .98, .77, .74, .082, .65, reed),
    ...[-.20, 0, .20].map((x) => box(x, 1.03, .79, .16, .15, .19, color))];
}

function matRoll() {
  return [box(0, .81, .84, 1.11, .25, .33, reed),
    ...[-.34, .34].map(x => box(x, .80, .84, .07, .28, .36, jade))];
}

function worker(id: VillageStop, world: SpringWorld, reduced: boolean): PropGroup {
  const speaking = world.opened && world.conversation === id;
  const at = villageShift(world.village, id, speaking ? world.startedTalking : world.tick, world.dry);
  const { x, z } = at, walk = at.walking && !speaking;
  const y = springHeightAt(x, z);
  const yaw = speaking ? Math.atan2(world.player.x - x, world.player.z - z) : at.yaw;
  const motion = reduced ? 0 : Math.sin(world.tick * (walk ? .16 : .081));
  const boxes: CubeArt[] = [];
  const hauling = walk && (id !== 'weaver' || world.village.mat !== 'carried');
  paintCitizen(boxes, { x, y, z, yaw }, workerColors[id], 0xd4ab88,
    { stride: walk ? motion * .57 : 0, wave: speaking ? .18 : motion * .14, working: !walk && !speaking,
      seated: id === 'guest' && !walk && at.station === 2 && world.village.mat === 'hung', carrying: hauling });
  if (hauling) {
    const load = id === 'weaver' ? matRoll() : crate(id === 'market' ? 0xe5a54b : 0x82a557);
    placeBoxes(boxes, { x, y, z, yaw }, load);
  }
  return { id: `spring-worker-${id}`, x, y, z, boxes };
}

function installedScreen(): PropGroup {
  const x = -22.4, z = 35.0, y = springHeightAt(x, z);
  const boxes = [craft(x, y + 3.14, z, 3.04, .11, .15, cedar, 'timber')];
  for (let i = 0; i < 18; i++) boxes.push(craft(x + (i - 8.5) * .159, y + 1.55, z, .151, 1.60,
    .089, i % 4 === 2 ? jade : reed, 'cloth'));
  return { id: 'guest-screen-installed', x, y, z, boxes };
}

function loom(): PropGroup {
  const { x, z } = villageStations.weaver;
  const lx = x - .46, lz = z - 1.36, y = springHeightAt(lx, lz);
  const boxes = [craft(lx, y + .47, lz, 1.47, .16, .57, cedar, 'timber'), craft(lx, y + 1.72, lz, 1.47, .13, .29, cedar, 'timber')];
  for (const dx of [-.67, .67]) boxes.push(craft(lx + dx, y, lz, .13, 1.88, .15, cedar, 'timber'));
  for (let i = 0; i < 12; i++) boxes.push(craft(lx + (i - 5.5) * .103, y + .58, lz, .071, 1.17,
    .039, i % 3 === 1 ? jade : reed, 'cloth'));
  return { id: 'spring-reed-loom', x: lx, y, z: lz, boxes };
}

function goods(world: SpringWorld): PropGroup[] {
  const mat = world.village.mat;
  const where = mat === 'carried' ? world.player : mat === 'sold' ? { x: 22.7, z: 43.4, y: .29, yaw: Math.PI / 2 }
    : { x: -23.9, z: 40.86, y: .23, yaw: 0 };
  const boxes: CubeArt[] = [];
  if (mat !== 'hung') placeBoxes(boxes, where, matRoll());
  const groups: PropGroup[] = [{ ...where, id: 'spring-reed-roll', boxes }];
  if (mat === 'hung') groups.push(installedScreen());
  const cargo = world.village.crop;
  if (cargo && freightArrived(world.village, world.tick)) {
    const packed: CubeArt[] = [];
    const at = { x: world.village.produceSold ? 23.19 : 19.55, z: 37.45, y: -.52, yaw: Math.PI / 2 };
    for (let i = 0; i < cargo.count; i++) placeBoxes(packed, { ...at, z: at.z + (i - 1) * .74 }, crate(cargo.kind === 'garden' ? 0x97af58 : 0xee9e45));
    groups.push({ ...at, id: 'spring-outbound-produce', boxes: packed });
  }
  return groups;
}

const loomArt = loom();

function porter(world: SpringWorld, reduced: boolean): PropGroup[] {
  const at = freightPose(world.village, world.tick);
  if (!at) return [];
  const y = springHeightAt(at.x, at.z), pose = { ...at, y }, boxes: CubeArt[] = [];
  paintCitizen(boxes, pose, 0xad8050, 0xcda181,
    { stride: reduced ? 0 : Math.sin(world.tick * .16) * .59, wave: 0, carrying: true });
  placeBoxes(boxes, pose, crate(world.branch === 'orchard' ? 0xf5a956 : 0xa2ac63));
  return [{ ...pose, id: 'spring-produce-porter', boxes }];
}

export function villageEffects(world: SpringWorld, reduced: boolean) {
  return [loomArt, ...goods(world), ...porter(world, reduced), ...Object.keys(workerColors).map(id => worker(id as VillageStop, world, reduced))];
}
