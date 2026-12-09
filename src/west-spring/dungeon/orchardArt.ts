import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { bellrootLayout, createBellroot, type BellrootState } from './bellroot';
import { engineCrew, graftCrew, spanCrew } from './orchardArtCrew';
import { engineEffects, orchardEngineArt } from './orchardArtEngine';
import { graftEffects, orchardGraftArt } from './orchardArtGraft';
import type { OrchardArtPlayer, OrchardChamber } from './orchardArtKit';
import { orchardSpanArt, spanEffects } from './orchardArtSpan';
import { orchardCave, orchardFloor, siltSurface } from './orchardArtStone';
import { ceramicEffects } from './orchardCeramicArt';
import type { OrchardGraftState, OrchardSpanState } from './orchardRooms';
import { orchardFooting, orchardGraftStations, orchardSpanStations, orchardWash, orchardWashBlocked } from './orchardRoomsLayout';

export type { OrchardChamber };
type OrchardArtFrame = { room: OrchardChamber; tick: number; player: OrchardArtPlayer; span: OrchardSpanState; graft: OrchardGraftState; engine?: BellrootState | null };

const obstacles = {
  span: [
    { ...orchardSpanStations.winch, w: 1.10, d: .70, h: 1.42 },
    { ...orchardSpanStations.jig, w: .81, d: .59, h: .82 },
    ...[-1, 1].flatMap(side => [-1, 1].map(which => ({ x: side * 2.34, z: which * 4.13, w: .34, d: .32, h: 4.34 }))),
    { x: -14.15, z: -13.2, w: 1.37, d: 1.81, h: 6.6 },
  ],
  graft: [
    { ...orchardGraftStations.reserve, w: .78, d: .50, h: 1.0 },
    ...Object.values(orchardGraftStations.forks).map(({ stem }) => ({ ...stem, w: .46, d: .44, h: 2.9 })),
    { x: -8.77, z: -12.60, w: 2.41, d: 1.52, h: 1.29 },
    { x: 8.77, z: -12.60, w: 2.41, d: 1.52, h: 1.29 },
    ...[-1, 1].map(side => ({ x: side * 14.15, z: -13.2, w: 1.37, d: 1.81, h: 6.6 })),
  ],
  engine: [
    { ...bellrootLayout.winch, w: .86, d: .53, h: 1.55 },
    { ...bellrootLayout.toolBench, w: .79, d: .55, h: 1.0 },
    { ...bellrootLayout.center, w: 2.29, d: 1.39, h: 4.98 },
  ],
};
const idleEngine = createBellroot();

function makeChamber(room: OrchardChamber): SpringScenery {
  const cave = orchardCave(room), heightAt = (x: number, z: number) => orchardFooting(room, x, z);
  const fixtures = room === 'span' ? orchardSpanArt() : room === 'graft' ? orchardGraftArt() : orchardEngineArt();
  return {
    ...cave, heightAt,
    tiles: orchardFloor(room, heightAt),
    art: [...cave.art, ...fixtures],
    surfaces: room === 'span' ? [
      siltSurface({ x: -17, z: -3.22 }, { x: orchardWash.bankWest, z: 3.22 }, -.89, true),
      siltSurface({ x: orchardWash.bankEast, z: -3.22 }, { x: 17, z: 3.22 }, -.89, true),
    ] : [],
    blocked(at, radius, height) {
      if (height > 1 && (Math.abs(at.x) + radius > 16.1 || at.z + radius > 16.1 || at.z - radius < -15.20)) return true;
      if (at.y < 7.1 && (Math.abs(at.x) - radius > 15.91 || at.z + radius < -15.49)) return true;
      if (orchardWashBlocked(room, at, radius, height)) return true;
      return obstacles[room].some(solid => at.y < solid.h && at.y + height > 0
        && Math.abs(at.x - solid.x) < solid.w + radius && Math.abs(at.z - solid.z) < solid.d + radius);
    },
  };
}

const chambers = { span: makeChamber('span'), graft: makeChamber('graft'), engine: makeChamber('engine') };

export function orchardScenery(room: OrchardChamber): SpringScenery {
  return chambers[room];
}

export function orchardEffects(world: OrchardArtFrame, reduced: boolean): PropGroup[] {
  if (world.room === 'span') return [...spanEffects(world.span, world.player, world.tick, reduced), ...spanCrew(world.span, world.tick, reduced)];
  if (world.room === 'graft') return [...graftEffects(world.graft, world.tick, reduced), ...ceramicEffects(world.graft, world.player),
    ...graftCrew(world.graft, world.tick, reduced)];
  const engine = world.engine ?? idleEngine;
  return [...engineEffects(engine, world.player, reduced), ...engineCrew(engine, reduced)];
}
