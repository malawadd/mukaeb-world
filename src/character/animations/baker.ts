import type { MukaebAppearance } from '../appearance';
import { createMukaeb } from '../rig/character';
import { disposeTree } from '../rig/geometry';
import { createAtlasRenderer } from './atlasRenderer';
import { actorSampleFrames, CAMERA_TARGET_Y, CAMERA_WORLD_HEIGHT, PAGE_ROWS } from './framing';
import { sampleClip, type Clip } from './model';
import { attachAnimationRig } from './rig';

export * from './framing';

export function createAnimationBaker(appearance: MukaebAppearance, sharedRenderer?: ReturnType<typeof createAtlasRenderer>) {
  const renderer = sharedRenderer ?? createAtlasRenderer();
  const rig = createMukaeb(appearance);
  const animation = attachAnimationRig(rig);
  let destroyed = false;

  function samplePage(clip: Clip, frames: readonly number[], directions: readonly number[]) {
    if (destroyed) throw new Error('Animation baker has been disposed');
    return renderer.page(rig.root, frames, directions, CAMERA_WORLD_HEIGHT, CAMERA_TARGET_Y, (frame) => {
      const pose = sampleClip(clip, frame);
      if (pose.hidden) return false;
      animation.apply(pose);
    });
  }

  return {
    samplePage,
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
