import { getRoamLoad, sampleTraffic, type Traffic, type TrafficPose } from '../performance/load';
import type { RoamFrame } from '../sceneTypes';
import type { Position } from '../sim/types';
import { box, palette as p, placeBoxes, type CubeArt } from './cubeArt';
import { paintCitizen } from './lifeArt';
import { paintVehicle } from './vehicleArt';

type Visible = (x: number, z: number, radius?: number, y?: number) => boolean;
const faces = [0xe0aa7e, 0xac755e, 0xb98772, 0xc29273, 0x936950];

function loadPieces(kind: NonNullable<TrafficPose['cargo']>, y: number, z: number, size: number, detailed: boolean): CubeArt[] {
  const color = kind === 'basket' ? 0xba8853 : kind === 'bundle' ? 0xbf7752 : 0xa5764d;
  const accent = kind === 'basket' ? 0xdcd1af : kind === 'bundle' ? 0x63a2a0 : 0xf1c172;
  const main = box(0, y, z, .64 * size, .33 * size, .55 * size, color);
  return detailed ? [main, box(0, y + .28 * size, z, .678 * size, .061 * size, .582 * size, accent)] : [main];
}

function worker(parts: CubeArt[], pose: TrafficPose, unit: Traffic, visualTime: number, reduced: boolean, detailed: boolean) {
  const working = pose.activity === 'work';
  const carrying = pose.cargo !== null;
  const pulse = reduced ? 0 : Math.sin(pose.progress * Math.PI * (pose.job === 'maintenance' ? 7 : 4));
  const wave = working ? .13 + pulse * .20 : 0;
  paintCitizen(parts, pose, unit.color, faces[Math.floor(unit.phase * 8) % faces.length],
    { stride: reduced ? 0 : Math.sin(visualTime * 7 + unit.phase) * Math.min(1, pose.speed * .62),
      carrying, working, wave }, true);
  if (pose.cargo) {
    const dip = working && !reduced ? .20 * Math.sin(pose.progress * Math.PI) : 0;
    placeBoxes(parts, pose, loadPieces(pose.cargo, .58 - dip, .65, .72, detailed));
  } else if (working && detailed) {
    if (pose.job === 'maintenance') {
      placeBoxes(parts, pose, [box(.53, .71 + wave, .36, .093, .29, .093, p.timber),
        box(.53, .92 + wave, .36, .24, .105, .14, p.shale)]);
    } else if (pose.job === 'gathering') {
      placeBoxes(parts, pose, [box(.5, .36 + wave * .5, .43, .081, .58, .079, p.timber),
        box(.5, .32 + wave * .5, .50, .24, .097, .20, 0xa4c5c4)]);
    } else {
      placeBoxes(parts, pose, [box(.39, .67 + wave, .36, .22, .10, .27, p.ivory)]);
    }
  }
}

function wagon(parts: CubeArt[], pose: TrafficPose, unit: Traffic, time: number, reduced: boolean, detailed: boolean) {
  paintVehicle(parts, pose, 'cart', time + unit.phase, reduced, unit.color, true);
  if (pose.cargo) {
    const shift = pose.activity === 'unload' && !reduced ? Math.min(.58, pose.progress * 1.35) : 0;
    const load = loadPieces(pose.cargo, 1.035 + shift * .12, -1.21, 1.75, detailed);
    placeBoxes(parts, pose, load.map((part) => ({ ...part, x: shift })));
  } else if (pose.activity === 'load' && detailed && !reduced) {
    const progress = Math.min(1, pose.progress / .58);
    const load = loadPieces('crate', .35 + progress * .69 + Math.sin(progress * Math.PI) * .38, -1.21, 1.75, true);
    placeBoxes(parts, pose, load.map((part) => ({ ...part, x: .94 * (1 - progress) })));
  }
  if (detailed) {
    const driver = { ...pose, x: pose.x + Math.sin(pose.yaw) * -.32, y: pose.y + 1.25,
      z: pose.z + Math.cos(pose.yaw) * -.32 };
    paintCitizen(parts, driver, unit.color, faces[1], { stride: 0, wave: 0, seated: true }, true);
  }
}

export function collectWorkTraffic(parts: CubeArt[], player: Position, seconds: number, frame: RoamFrame, visible: Visible) {
  const load = getRoamLoad(frame.load);
  const detailed = (pose: TrafficPose) => (pose.x - player.x) ** 2 + (pose.z - player.z) ** 2 < 39 ** 2;
  let actors = 0, carts = 0;
  for (const unit of load.actors) {
    const pose = sampleTraffic(unit, seconds);
    if (!visible(pose.x, pose.z, 1.5, pose.y)) continue;
    worker(parts, pose, unit, seconds, frame.reducedMotion, detailed(pose));
    actors++;
  }
  for (const unit of load.carts) {
    const pose = sampleTraffic(unit, seconds);
    if (!visible(pose.x, pose.z, 3.5, pose.y)) continue;
    wagon(parts, pose, unit, seconds, frame.reducedMotion, detailed(pose));
    carts++;
  }
  return { actors, carts };
}
