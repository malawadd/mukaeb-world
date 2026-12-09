import type { MukaebAppearance } from '../appearance';
import { createMukaeb } from '../rig/character';
import { disposeTree } from '../rig/geometry';
import { createAtlasRenderer } from './atlasRenderer';
import { actorSampleFrames, CAMERA_TARGET_Y, CAMERA_WORLD_HEIGHT, PAGE_ROWS } from './framing';
import { sampleClip, type Clip, type ResolvedPose } from './model';
import { attachAnimationRig } from './rig';

export * from './framing';

export function createAnimationBaker(appearance: MukaebAppearance, sharedRenderer?: ReturnType<typeof createAtlasRenderer>,
  prepare?: (rig: ReturnType<typeof createMukaeb>) => void) {
  const renderer = sharedRenderer ?? createAtlasRenderer();
  const rig = createMukaeb(appearance);
  let animation: ReturnType<typeof attachAnimationRig>;
  try {
    prepare?.(rig);
    animation = attachAnimationRig(rig);
  } catch (error) {
    disposeTree(rig.root);
    if (!sharedRenderer) renderer.destroy();
    throw error;
  }
  let destroyed = false;

  function renderPage(frames: readonly number[], directions: readonly number[], view: { worldHeight: number; targetY: number },
    sample: (frame: number) => ResolvedPose) {
    if (destroyed) throw new Error('Animation baker has been disposed');
    return renderer.page(rig.root, frames, directions, view.worldHeight, view.targetY, (frame) => {
      const pose = sample(frame);
      if (pose.hidden) return false;
      animation.apply(pose);
    });
  }

  function samplePage(clip: Clip, frames: readonly number[], directions: readonly number[]) {
    return renderPage(frames, directions, { worldHeight: CAMERA_WORLD_HEIGHT, targetY: CAMERA_TARGET_Y }, (frame) => sampleClip(clip, frame));
  }

  return {
    samplePage,
    posePage(pose: ResolvedPose, directions: readonly number[], view: { worldHeight: number; targetY: number }) {
      return renderPage([0], directions, view, () => pose);
    },
    bakeActorPage(clip: Clip, firstSampleIndex: number, directions: readonly number[]) {
      const frames = actorSampleFrames(clip).slice(firstSampleIndex, firstSampleIndex + PAGE_ROWS);
      return samplePage(clip, frames, directions);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      disposeTree(rig.root);
      if (!sharedRenderer) renderer.destroy();
    },
  };
}
