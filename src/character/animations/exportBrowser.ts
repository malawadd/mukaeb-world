import { defaultAppearance } from '../appearance';
import { createAnimationBaker } from './baker';
import { animationClips, animationGroups, getClip } from './catalog';
import { drawClipEffect, effectWindow } from './effects';
import { actorSampleFrames, CAMERA_WORLD_HEIGHT, CELL, DIRECTIONS, directionYaw, PAGE_ROWS, PIVOT } from './framing';
import { effectIds, FPS, sampleClip, type Clip, type EffectId } from './model';

function rowsFor(clip: Clip) {
  const frames = actorSampleFrames(clip);
  return Array.from({ length: Math.ceil(frames.length / PAGE_ROWS) }, (_, page) => {
    const firstSample = page * PAGE_ROWS;
    return { file: `page-${String(page + 1).padStart(2, '0')}.png`, firstSample, rows: Math.min(PAGE_ROWS, frames.length - firstSample) };
  });
}

function clipManifest(clip: Clip) {
  return {
    id: clip.id, label: clip.label, frames: clip.frames, playback: clip.playback,
    sampleFrames: actorSampleFrames(clip), cues: clip.cues, travel: clip.travel,
    effects: clip.effects, pages: rowsFor(clip),
  };
}

const sources = effectIds.map((id) => {
  const clip = animationClips.find((entry) => entry.effects.includes(id));
  if (!clip) throw new Error(`No source clip for ${id}`);
  return { id, clip };
});

export const exportSpec = {
  index: {
    version: 1, clockFps: FPS, nominalSheetFps: FPS / 2, cellSize: CELL, pageRows: PAGE_ROWS, pivot: PIVOT,
    worldUnitsPerPixel: CAMERA_WORLD_HEIGHT / CELL,
    columns: DIRECTIONS.map((direction) => ({ column: direction, yawRadians: directionYaw(direction) })),
    groups: animationGroups.map(({ id, label, clips }) => ({ id, label, clips: clips.map((clip) => clip.id) })),
    effects: effectIds,
  },
  actors: animationClips.map(clipManifest),
  effects: sources.map(({ id, clip }) => ({
    id, sourceClip: clip.id, playback: clip.playback, sampleFrames: actorSampleFrames(clip),
    window: effectWindow(clip), pages: rowsFor(clip), ...(id === 'blink' ? { alsoUsedBy: 'cast-blink-in' } : {}),
  })),
};

function verifyPage(canvas: HTMLCanvasElement, label: string, emptyRows: readonly boolean[]) {
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels) throw new Error('Could not inspect the exported PNG');
  for (const [row, mayBeEmpty] of emptyRows.entries()) {
    for (const direction of DIRECTIONS) {
      let minX = CELL, minY = CELL, maxX = -1, maxY = -1;
      for (let y = 0; y < CELL; y++) {
        const start = ((y + row * CELL) * canvas.width + direction * CELL) * 4 + 3;
        for (let x = 0; x < CELL; x++) {
          if (!pixels[start + x * 4]) continue;
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
      }
      const cell = `${label} row ${row + 1} facing ${direction}`;
      if ((maxX === -1) !== mayBeEmpty) throw new Error(`${cell} has unexpected transparency`);
      if (!mayBeEmpty && (minX < 8 || minY < 8 || maxX >= CELL - 8 || maxY >= CELL - 8)) {
        throw new Error(`${cell} has insufficient padding (${minX}, ${minY})–(${maxX}, ${maxY})`);
      }
    }
  }
}

export function createExportSession(look = defaultAppearance) {
  const baker = createAnimationBaker(look);

  function actor(id: string, first: number, encode: boolean) {
    const clip = getClip(id);
    if (!clip) throw new Error(`Unknown animation ${id}`);
    const page = baker.bakeActorPage(clip, first, DIRECTIONS);
    const frames = actorSampleFrames(clip).slice(first, first + PAGE_ROWS);
    verifyPage(page, `${id} samples ${first + 1}–${first + frames.length}`, frames.map((frame) => sampleClip(clip, frame).hidden));
    return encode ? page.toDataURL('image/png') : null;
  }

  function effect(id: EffectId, first: number, encode: boolean) {
    const source = sources.find((entry) => entry.id === id);
    if (!source) throw new Error(`Unknown effect ${id}`);
    const clip = source.clip;
    const frames = actorSampleFrames(clip).slice(first, first + PAGE_ROWS);
    const tile = document.createElement('canvas'), page = document.createElement('canvas');
    tile.width = tile.height = CELL;
    page.width = CELL * DIRECTIONS.length;
    page.height = CELL * frames.length;
    const tileContext = tile.getContext('2d'), pageContext = page.getContext('2d');
    if (!tileContext || !pageContext) throw new Error('Canvas 2D unavailable');
    frames.forEach((frame, row) => {
      for (const direction of DIRECTIONS) {
        drawClipEffect(tileContext, clip, id, frame, direction);
        pageContext.drawImage(tile, direction * CELL, row * CELL);
      }
    });
    const window = effectWindow(clip);
    verifyPage(page, `${id} samples ${first + 1}–${first + frames.length}`, frames.map((frame) => frame < window.start || frame > window.end));
    return encode ? page.toDataURL('image/png') : null;
  }

  return { actor, effect, destroy: baker.destroy };
}
