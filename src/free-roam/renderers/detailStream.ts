import { CHUNK_SIZE, clamp } from '../sim/terrain';
import type { Point } from '../sim/types';
import { basinCells, type Cell } from './groundArt';
import type { CameraCoverage } from './orbitCamera';

export const DETAIL_BUILDS_PER_FRAME = 4;
const EVICTIONS_PER_FRAME = 4;
const HOLD_SECONDS = 1.8;
const FADE_SECONDS = .38;
const threshold = .005;
type Wanted = { cell: Cell; opacity: number; priority: number };
type Detail = { setOpacity: (opacity: number) => void; destroy: () => void; boxes: number };
type Entry = { resource: Detail; opacity: number; applied: number; lastWanted: number };

function requests(origin: Point, air: number, level: number, coverage: (cell: Cell) => boolean) {
  const radius = 53 + Math.min(22, air * .5) + level * 13;
  const wanted: Wanted[] = [];
  for (const cell of basinCells) {
    const distance = Math.hypot(cell.x - origin.x, cell.z - origin.z);
    if (distance > radius + CHUNK_SIZE || (distance > CHUNK_SIZE * 1.45 && !coverage(cell))) continue;
    const opacity = clamp((radius + CHUNK_SIZE - distance) / (CHUNK_SIZE * 1.38), 0, 1);
    if (opacity > threshold) wanted.push({ cell, opacity, priority: distance });
  }
  return wanted.sort((first, next) => first.priority - next.priority);
}

export function perspectiveDetails(origin: Point, air: number, level: number, camera: CameraCoverage) {
  const forwardX = -Math.sin(camera.yaw), forwardZ = -Math.cos(camera.yaw);
  const spread = Math.tan(Math.min(1.4, camera.halfFov + .27));
  const rear = 24 + Math.sin(camera.lookDown) * 28;
  return requests(origin, air, level, (cell) => {
    const x = cell.x - camera.position.x, z = cell.z - camera.position.z;
    const distance = x * forwardX + z * forwardZ;
    if (distance < -rear) return false;
    const across = Math.abs(x * forwardZ - z * forwardX);
    return across < 25 + Math.max(0, distance) * spread;
  });
}

export function overheadDetails(origin: Point, air: number, level: number, projectedViewport: (cell: Cell) => boolean) {
  return requests(origin, air, level, projectedViewport);
}

export function createDetailStream() {
  const resident = new Map<string, Entry>();
  let frameTime = 0;
  let now = 0;
  let started = false;

  function clear() {
    for (const entry of resident.values()) entry.resource.destroy();
    resident.clear();
  }

  function update(wanted: readonly Wanted[], elapsed: number, build: (cell: Cell) => Detail, reduced: boolean) {
    const delta = started ? clamp(elapsed - frameTime, 0, .08) : 1 / 60;
    now += delta;
    frameTime = elapsed;
    started = true;
    const targets = new Map(wanted.map(({ cell, opacity }) => [cell.key, opacity]));
    let builds = 0, evictions = 0, blocks = 0, visibleCells = 0;
    for (const { cell } of wanted) {
      if (builds >= DETAIL_BUILDS_PER_FRAME) break;
      if (resident.has(cell.key)) continue;
      const resource = build(cell);
      resource.setOpacity(0);
      resident.set(cell.key, { resource, opacity: 0, applied: 0, lastWanted: now });
      builds++;
    }
    for (const [key, entry] of resident) {
      const wantedOpacity = targets.get(key);
      if (wantedOpacity !== undefined) entry.lastWanted = now;
      const target = wantedOpacity ?? (now - entry.lastWanted < .28 ? entry.opacity : 0);
      const difference = target - entry.opacity;
      entry.opacity += Math.sign(difference) * Math.min(Math.abs(difference), reduced ? 1 : delta / FADE_SECONDS);
      const opacity = Math.round(entry.opacity * 10) / 10;
      if (opacity !== entry.applied) {
        entry.resource.setOpacity(opacity);
        entry.applied = opacity;
      }
      if (opacity > 0) {
        visibleCells++;
        blocks += entry.resource.boxes;
      } else if (wantedOpacity === undefined && now - entry.lastWanted > HOLD_SECONDS && evictions < EVICTIONS_PER_FRAME) {
        entry.resource.destroy();
        resident.delete(key);
        evictions++;
      }
    }
    return { builds, evictions, blocks, visibleCells, residentCells: resident.size };
  }

  return { update, clear, get residentCells() { return resident.size; } };
}
