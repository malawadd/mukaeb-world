import type { Position } from '../../free-roam/sim/types';
import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { kilnCreatureArt } from './kilnCreatureArt';
import { kilnCrew } from './kilnPeople';
import { kilnEntranceCover } from './kilnLayout';
import { kilnPigments as c, kilnWorkshop } from './kilnParts';
import { kilnBand, kilnReleaseLine, kilnSectors, kilnStations, kilnStrikeWindow, type KilnState, type Sector } from './kilnTrial';
import { wheelArt } from './vaultDevices';
import { vaultDressing } from './vaultDressing';
import { vaultFloor, vaultGroup, vaultWalls } from './vaultStone';

const room = vaultWalls('kiln');
const detail = vaultDressing('kiln');
const solidBench = { ...kilnStations.prep, w: 1.0, d: .61 };
const workFixtures = [solidBench, ...Object.values(kilnStations.bellows).map(at => ({ ...at, w: .70, d: .62 })),
  ...kilnStations.shields.map(at => ({ x: at.x + .88 * Math.sign(at.x), z: at.z, w: .23, d: 1.13 }))];
const { halfWidth, edge } = kilnEntranceCover;
const cover = vaultGroup('kiln-cover-line', 0, edge, [craft(0, .028, edge, halfWidth * 2, .058, .16, c.mint, 'tile', 'dressed'),
  ...[-halfWidth, halfWidth].map(x => craft(x, .029, edge + 1.4, .16, .058, 2.80, c.mint, 'tile', 'dressed')),
  craft(kilnStations.prep.x, .032, edge + .53, 1.37, .041, .84, c.glaze, 'tile', 'dressed'),
  ...[-.34, 0, .34].map(x => craft(kilnStations.prep.x + x, .076, edge + .43, .21, .027, .40, c.mint, 'tile', 'dressed', Math.PI / 4))]);
const chamber: SpringScenery = {
  tiles: vaultFloor('kiln'),
  art: [...room.art, ...kilnWorkshop(), ...detail.art, cover],
  shades: detail.shades,
  heightAt: () => 0,
  blocked: (at, radius, height) => room.blocked(at, radius, height) || height > 1 && (
    at.z < -11.52 + radius && Math.abs(at.x) < 7.2 + radius ||
    workFixtures.some(fixture => Math.abs(at.x - fixture.x) < fixture.w + radius && Math.abs(at.z - fixture.z) < fixture.d + radius)
  ),
  interior: { background: 0x222137, fill: 0xe7c3b9, sun: 0xffaf73, tint: 0xf2c0a5 },
};

export function kilnScenery() { return chamber; }

function bellowsArt(state: KilnState, sector: Sector, reduced: boolean) {
  const { x, z } = kilnStations.bellows[sector], mode = state.bellows[sector];
  const hot = mode === 1, vacuum = mode === 2, push = state.phase === 'release' && kilnReleaseLine(state.dry)[state.releaseLeg] === sector;
  const tint = push ? c.mint : hot ? c.molten : vacuum ? 0x8cafe4 : c.ashen;
  const frame = reduced ? 0 : Math.sin(state.tick * (hot ? .132 : .079)) * .08;
  const wheel = wheelArt(`kiln-${sector}`, x, z, .32 + mode * 1.11, tint, 1.063);
  const boxes = [...wheel.boxes,
    craft(x, .008, z - .86, 1.78, .22, 1.48, c.basalt, 'stone', 'dressed'),
    craft(x, .28, z - .79, 1.51, .32 + frame, .91, c.slip, 'cloth', 'dressed'),
    craft(x, .59 + frame, z - .79, 1.57, .19, 1.03, c.copper, 'timber', 'outcrop')];
  for (let i = 0; i < 3; i++) {
    boxes.push(craft(x + (i - 1) * .43, .73 + frame, z - .83, .17, .13, .29,
      mode === i ? tint : c.basalt, mode === i ? 'lamp' : 'tile', 'dressed'));
  }
  return { ...wheel, boxes };
}

function seamArt(state: KilnState, sector: Sector, reduced: boolean) {
  const { x, z } = kilnStations.seams[sector], seam = state.fractures[sector], band = kilnBand(sector, seam.layers, state.dry);
  const heated = seam.temperature > band.high, inBand = !heated && seam.temperature >= band.low;
  const ready = kilnStrikeWindow(seam, state.tick), sealed = seam.phase === 'sealed', warped = seam.phase === 'warped';
  const facing = sector === 'north' ? 0 : sector === 'west' ? .16 : -.16;
  const tint = ready ? 0xffedac : warped ? 0xf5826b : sealed || inBand ? c.mint : heated ? c.flame : 0x969abc;
  const wax = reduced ? 0 : Math.sin(state.tick * .102 + z * .78) * .10;
  const stone = [craft(x, -.025, z, 2.63, .25, 1.98, c.basalt, 'stone', 'outcrop', facing),
    craft(x, .224, z, 2.17, .078, 1.51, warped ? c.copper : sealed ? c.glaze : c.coal, 'tile', 'dressed', facing)];
  for (let i = 0; i < 7; i++) {
    stone.push(craft(x + (i - 3) * .22, .29, z + (i % 2 ? .04 : -.055), .24,
      .044 + (ready ? .035 : 0), sealed ? .74 : .12 + i % 3 * .055, tint,
      ready || inBand || sealed || warped ? 'lamp' : 'tile', 'outcrop', i * 1.35));
  }
  if (seam.phase === 'bonding' || seam.layers || warped) {
    const q = sealed ? 1.50 : .80;
    stone.push(craft(x, .285, z + .35, q, .08, .54, sealed ? c.glaze : tint,
      sealed || ready || warped ? 'lamp' : 'tile', 'dressed', facing));
  }
  const monitorX = x + (sector === 'west' ? -1.52 : 1.52), monitorZ = z - .46;
  const scale = .018, base = .41;
  const gauge = [craft(monitorX, 0, monitorZ, .42, 2.48, .42, c.coal, 'stone', 'dressed'),
    craft(monitorX, base, monitorZ + .24, .22, 1.79, .062, 0x47434f, 'stone', 'dressed')];
  if (!sealed) {
    gauge.push(craft(monitorX, base, monitorZ + .32, .115, Math.min(1.8, .018 + seam.temperature * scale),
      .043, tint, 'lamp', 'dressed'));
    for (const boundary of [band.low, band.high]) gauge.push(craft(monitorX, base + boundary * scale, monitorZ + .342,
      .37, .050, .047, c.chalk, 'tile', 'dressed'));
  } else {
    gauge.push(craft(monitorX, base + .81, monitorZ + .298, .24, .33, .13, c.mint, 'lamp', 'outcrop', Math.PI / 4));
  }
  if (ready) gauge.push(craft(monitorX, 2.49 + wax, monitorZ, .19, .25, .19, tint, 'lamp', 'outcrop'));
  for (let i = 0; i < 2; i++) gauge.push(craft(monitorX + (i - .5) * .182, 2.27, monitorZ + .258, .119, .125,
    .07, i < seam.layers ? c.mint : c.ashen, i < seam.layers ? 'lamp' : 'tile', 'outcrop'));
  return [{ ...vaultGroup(`kiln-seam-${sector}`, x, z, stone), groundEffect: true },
    vaultGroup(`kiln-meter-${sector}`, monitorX, monitorZ, gauge, 1.19)];
}

function airflow(state: KilnState, reduced: boolean) {
  if (state.phase !== 'release') return [];
  const { origin: a, target: b } = state.cinderwing;
  const dx = b.x - a.x, dz = b.z - a.z, run = Math.hypot(dx, dz);
  if (run < .1) return [];
  const yaw = Math.atan2(dx, dz), tint = state.turbulence > .38 ? c.flame : c.mint;
  const marks: CubeArt[] = [], next = kilnReleaseLine(state.dry)[state.releaseLeg];
  const energized = next && state.bellows[next] === 1;
  if (energized) for (let i = 0; i < 6; i++) {
    const u = (i / 6 + (reduced ? .08 : state.tick * .009)) % 1;
    const x = a.x + dx * u, z = a.z + dz * u, h = .48 + Math.sin(u * Math.PI) * .32;
    marks.push(craft(x, h, z, .088, .078, 1.03 + i % 3 * .21, tint, 'lamp', 'dressed', yaw));
  }
  for (const side of [-1, 1]) {
    marks.push(craft(b.x + side * dz / run * .61, .07, b.z - side * dx / run * .61, .10, .043, 1.23,
      c.mint, 'lamp', 'dressed', yaw - side * .51));
  }
  return [{ ...vaultGroup('kiln-airflow-pocket', b.x, b.z, marks), groundEffect: true }];
}

function hearthArt(state: KilnState, reduced: boolean) {
  const { z } = kilnStations.hearth, x = -1.86, finished = state.phase === 'complete';
  const tint = finished ? c.mint : c.flame;
  const boxes = [craft(x, .005, z, 1.81, .18, 1.09, c.basalt, 'stone', 'dressed'),
    craft(x, .18, z, .93, .28, .63, c.coal, 'stone', 'dressed'),
    craft(x, .43, z, 1.10, .17, .71, c.brass, 'tile', 'dressed')];
  if (finished) boxes.push({ ...craft(x, .61, z, .69, .053, .41, tint, 'lamp', 'dressed', -.19), riseZ: .22 });
  else if (!reduced) for (let i = 0; i < 4; i++) {
    boxes.push(craft(x + (i - 1.5) * .11, .51 + Math.sin(state.tick * .115 + i * 1.1) * .07, z, .10,
      .19 + .031 * i, .13, shade(tint, .91 + i * .09), 'lamp', 'outcrop'));
  }
  else boxes.push(craft(x, .58, z, .36, .17, .17, tint, 'lamp', 'outcrop'));
  return vaultGroup('kiln-hearth', x, z, boxes);
}

function furnaceHeat(state: KilnState, reduced: boolean) {
  return [-1, 1].map(side => {
    const x = side * 4.9, z = -10.77;
    const temperature = state.fractures[side < 0 ? 'west' : 'east'].temperature;
    const bright = state.phase === 'glaze' && temperature > 51;
    const f = bright ? 1 : .62, boxes: CubeArt[] = [];
    for (let i = 0; i < 7; i++) {
      const phase = reduced ? 0 : Math.sin(state.tick * .091 + i * 1.41);
      const vent = x + (i - 3) * .171;
      boxes.push({ ...craft(vent, .76 + (i % 3) * .10, z, .14, f * (.38 + (i % 2) * .29 + phase * .15),
        .11, i % 3 ? c.flame : c.molten, 'lamp', 'outcrop'), riseZ: -.11 });
      if (!reduced && bright) {
        const lift = (state.tick * .010 + i / 7) % 1;
        boxes.push({ ...craft(vent + phase * .12, 1.14 + lift * .64, z + lift * .23, .055, .079 + lift * .055, .051,
          0xffbc75, 'lamp', 'outcrop'), alpha: .67 - lift * .40 });
      }
    }
    return vaultGroup(`kiln-furnace-heat-${side}`, x, z, boxes, 1.1);
  });
}

export function kilnEffects(state: KilnState, player: Position, reduced: boolean): PropGroup[] {
  const { tick } = state;
  const assist = state.assist ?? state.lastAssist;
  const atBench = { x: -3.6, z: 7.7 };
  const turn = assist ? kilnStations.bellows[assist.sector] : atBench;
  const d = assist ? 1 - Math.abs(assist.executeAt - tick) / 110 : 0;
  const f = Math.max(0, Math.min(1, d));
  const dx = turn.x - atBench.x, dz = turn.z - atBench.z, returning = !state.assist && f > 0;
  const keeper = { x: atBench.x + dx * f, z: atBench.z + dz * f,
    yaw: f > 0 ? Math.atan2(returning ? -dx : dx, returning ? -dz : dz) : .45 };
  const scout = { x: 9.0, z: 1.52, yaw: Math.atan2(player.x - 9, player.z - 1.52) };
  return [
    ...kilnSectors.flatMap(sector => [bellowsArt(state, sector, reduced), ...seamArt(state, sector, reduced)]),
    ...airflow(state, reduced), hearthArt(state, reduced), ...furnaceHeat(state, reduced), ...kilnCreatureArt(state, reduced),
    kilnCrew('narin', keeper, tick, reduced, f > 0 && f < 1), kilnCrew('sami', scout, tick, reduced),
  ];
}
