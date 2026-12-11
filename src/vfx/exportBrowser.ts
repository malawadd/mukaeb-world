import { actorSampleFrames, CELL, DIRECTIONS, PAGE_ROWS, directionYaw } from '../character/animations/framing';
import { verifyAtlasPage } from '../character/animations/verifyAtlasPage';
import { getStudy, vfxGroups } from './catalog';
import { drawCanvasEffects } from './drawing';
import { atlasProjection, measureStudy } from './framing';
import { FPS } from './model';
import { createStudySampler } from './sampler';

export const vfxExportIndex = {
  version: 1, clockFps: FPS, nominalSheetFps: FPS / 2, cellSize: CELL, pageRows: PAGE_ROWS,
  groups: vfxGroups.map(({ id, label, studies }) => ({ id, label, studies: studies.map((study) => study.id) })),
};

export function createVfxExportSession() {
  let active: ReturnType<typeof createStudySampler> | undefined;
  let selected: { id: string; variant: string; framing: ReturnType<typeof measureStudy>; directions: readonly number[]; frames: number[] } | undefined;

  return {
    study(id: string) {
      const study = getStudy(id);
      return {
        id, label: study.label, family: study.family, status: study.status,
        variants: study.variants.map((variant) => ({ id: variant.id, label: variant.label, manifest: `${variant.id}/clip.json` })),
      };
    },
    prepare(id: string, variantId: string) {
      active?.destroy();
      const study = getStudy(id);
      const variant = study.variants.find(({ id }) => id === variantId);
      if (!variant) throw new Error(`Unknown VFX outcome ${id}/${variantId}`);
      const sampler = active = createStudySampler(study, variant);
      const framing = measureStudy(sampler, study.directional);
      const directions = study.directional ? DIRECTIONS : [0];
      const frames = actorSampleFrames(sampler.timeline);
      selected = { id, variant: variantId, framing, directions, frames };
      const pages = Array.from({ length: Math.ceil(frames.length / PAGE_ROWS) }, (_, page) => {
        const firstSample = page * PAGE_ROWS;
        return { file: `page-${String(page + 1).padStart(2, '0')}.png`, firstSample, rows: Math.min(PAGE_ROWS, frames.length - firstSample) };
      });
      const registration = atlasProjection(framing, directions[0]);
      const contact = sampler.timeline.cues.find(({ phase }) => phase === 'impact')?.frame
        ?? sampler.timeline.cues.find(({ phase }) => phase === 'cast')?.frame ?? 0;
      const { root, hand, tip } = sampler.atFrame(contact);
      return {
        study: id, id: variantId, label: variant.label, frames: sampler.timeline.frames, playback: sampler.timeline.playback,
        pivot: registration.pivot, worldUnitsPerPixel: 1 / registration.units, center: framing.center,
        columns: directions.map((direction, column) => ({ column, yawRadians: directionYaw(direction) })),
        anchors: { frame: contact, origin: root, hand, weaponTip: tip, target: sampler.target },
        ...(study.radius === undefined ? {} : { radius: study.radius }),
        cues: sampler.timeline.cues, sampleFrames: frames, pages,
      };
    },
    png(first: number) {
      if (!selected || !active) throw new Error('Select a VFX outcome before rendering a page');
      const { id, variant, framing, directions, frames } = selected;
      const page = frames.slice(first, first + PAGE_ROWS);
      const canvas = document.createElement('canvas');
      canvas.width = directions.length * CELL;
      canvas.height = page.length * CELL;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('VFX atlas export needs a 2D canvas');
      const projections = directions.map((direction) => atlasProjection(framing, direction));
      const emptyRows: boolean[] = [];
      for (const [row, frame] of page.entries()) {
        const effects = active.sample(frame);
        const ground = effects.filter(mark => mark.layer === 'ground');
        const world = effects.filter(mark => mark.layer !== 'ground');
        emptyRows.push(!effects.length);
        for (const [column, { units, at }] of projections.entries()) {
          ctx.save();
          ctx.translate(column * CELL, row * CELL);
          drawCanvasEffects(ctx, ground, at, units);
          drawCanvasEffects(ctx, world, at, units);
          ctx.restore();
        }
      }
      verifyAtlasPage(canvas, `${id}/${variant} samples ${first + 1}–${first + page.length}`, emptyRows, directions);
      return canvas.toDataURL('image/png');
    },
    destroy() {
      active?.destroy();
      active = undefined;
      selected = undefined;
    },
  };
}
