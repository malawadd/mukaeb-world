import { createAtlasRenderer } from '../character/animations/atlasRenderer';
import { actorSampleFrames, CAMERA_ELEVATION, CELL, PAGE_ROWS } from '../character/animations/framing';
import { disposeTree } from '../character/rig/geometry';
import { creatureClip, speciesCatalog, type SpeciesId } from './catalog';
import { sampleClip, type CreatureRig, type Species } from './model';

export function creatureFraming({ worldHeight, targetY }: Pick<Species, 'worldHeight' | 'targetY'>) {
  return {
    pivot: { x: CELL / 2, y: (.5 + targetY * Math.cos(CAMERA_ELEVATION) / worldHeight) * CELL },
    worldUnitsPerPixel: worldHeight / CELL,
  };
}

export function createCreatureBaker(sharedRenderer?: ReturnType<typeof createAtlasRenderer>) {
  const renderer = sharedRenderer ?? createAtlasRenderer();
  const rigs = new Map<SpeciesId, CreatureRig>();
  function samplePage(id: SpeciesId, clipId: string, frames: readonly number[], directions: readonly number[]) {
    const species = speciesCatalog[id], clip = creatureClip(id, clipId);
    let rig = rigs.get(id);
    if (!rig) {
      rig = species.createRig();
      rigs.set(id, rig);
    }
    const activeRig = rig;
    return renderer.page(rig.root, frames, directions, species.worldHeight, species.targetY,
      (frame) => activeRig.apply(sampleClip(clip, frame)));
  }

  return {
    samplePage,
    page(id: SpeciesId, clipId: string, first: number, directions: readonly number[]) {
      const frames = actorSampleFrames(creatureClip(id, clipId)).slice(first, first + PAGE_ROWS);
      return samplePage(id, clipId, frames, directions);
    },
    destroy() {
      rigs.forEach((rig) => disposeTree(rig.root));
      rigs.clear();
      if (!sharedRenderer) renderer.destroy();
    },
  };
}
