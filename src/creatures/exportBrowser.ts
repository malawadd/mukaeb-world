import { actorSampleFrames, CELL, DIRECTIONS, directionYaw, PAGE_ROWS } from '../character/animations/framing';
import { verifyAtlasPage } from '../character/animations/verifyAtlasPage';
import { createCreatureBaker, creatureFraming } from './baker';
import { creatureClip, creatureSpecies, type SpeciesId } from './catalog';
import { encounters } from './encounters';
import { FPS, type Clip } from './model';

function clipManifest(clip: Clip) {
  const sampleFrames = actorSampleFrames(clip);
  const pages = Array.from({ length: Math.ceil(sampleFrames.length / PAGE_ROWS) }, (_, page) => {
    const firstSample = page * PAGE_ROWS;
    return {
      file: `page-${String(page + 1).padStart(2, '0')}.png`,
      firstSample, rows: Math.min(PAGE_ROWS, sampleFrames.length - firstSample),
    };
  });
  return {
    id: clip.id, label: clip.label, frames: clip.frames, playback: clip.playback,
    sampleFrames, cues: clip.cues, travel: clip.travel, pages,
  };
}

const species = creatureSpecies.map(({ id, label, clips, worldHeight, targetY }) => ({
  id, label, framing: { ...creatureFraming({ worldHeight, targetY }), worldHeight, targetY },
  clips: clips.map(clipManifest),
}));

export const creatureExportSpec = {
  index: {
    version: 1, clockFps: FPS, nominalSheetFps: FPS / 2, cellSize: CELL, pageRows: PAGE_ROWS,
    columns: DIRECTIONS.map((direction) => ({ column: direction, yawRadians: directionYaw(direction) })),
    species: species.map(({ id, label }) => ({ id, label, manifest: `species/${id}/index.json` })),
    encounters: encounters.map(({ id, label }) => ({ id, label, manifest: `encounters/${id}.json` })),
  },
  species,
  encounters,
};

export function createCreatureExportSession() {
  const baker = createCreatureBaker();
  return {
    png(speciesId: SpeciesId, clipId: string, first: number) {
      const samples = actorSampleFrames(creatureClip(speciesId, clipId)).slice(first, first + PAGE_ROWS);
      const canvas = baker.page(speciesId, clipId, first, DIRECTIONS);
      verifyAtlasPage(canvas, `${speciesId}/${clipId} samples ${first + 1}–${first + samples.length}`, samples.map(() => false));
      return canvas.toDataURL('image/png');
    },
    destroy: baker.destroy,
  };
}
