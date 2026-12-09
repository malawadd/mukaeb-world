import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import type { GlassbackState } from './glassbackLayout';
import { lanternCave, lanternCaveFloor } from './lanternArtCave';
import { matronCrew, railCrew } from './lanternArtCrew';
import { galleryFauna } from './lanternArtFauna';
import type { Fixture, LanternArtPlayer, LanternChamber } from './lanternArtKit';
import { matronFixtures, matronMotion, matronStatic } from './lanternArtMatron';
import { railChamberArt, railFixtures } from './lanternArtRails';
import { railMotion } from './lanternArtTram';
import type { LanternRailState } from './lanternRailState';

export type { LanternChamber };
type LanternFrame = { room: LanternChamber; tick: number; player: LanternArtPlayer; rail: LanternRailState; matron?: GlassbackState | null };

function buildChamber(room: LanternChamber): SpringScenery {
  const cave = lanternCave(room);
  const fixtures: Fixture[] = room === 'matron' ? matronFixtures : railFixtures(room);
  return { ...cave, art: [...cave.art, ...(room === 'matron' ? matronStatic() : railChamberArt(room))],
    tiles: lanternCaveFloor(room), heightAt: () => 0,
    blocked(at, radius, height) {
      if (height > 1 && (Math.abs(at.x) + radius > 16 || at.z + radius > 16 || at.z - radius < -15.21)) return true;
      if (at.y < 7 && (Math.abs(at.x) - radius > 16.13 || at.z + radius < -15.72)) return true;
      return fixtures.some(piece => at.y < piece.height && at.y + height > 0 &&
        Math.abs(at.x - piece.at.x) < piece.halfWidth + radius && Math.abs(at.z - piece.at.z) < piece.halfDepth + radius);
    },
  };
}

const chambers = { yard: buildChamber('yard'), gallery: buildChamber('gallery'), matron: buildChamber('matron') };

export function lanternScenery(room: LanternChamber): SpringScenery {
  return chambers[room];
}

export function lanternEffects(frame: LanternFrame, reduced: boolean): PropGroup[] {
  const { room, rail, player, tick, matron } = frame;
  if (room === 'matron') return matron ? [...matronMotion(matron, reduced), ...matronCrew(matron, reduced)] : [];
  return [...railMotion(rail, player, tick, reduced), ...railCrew(room, rail, tick, reduced),
    ...(room === 'gallery' ? galleryFauna(rail.glassbacks, tick, reduced) : [])];
}
