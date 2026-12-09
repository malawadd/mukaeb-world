import { createCameraControls, type CameraControls } from './cameraInput';
import type { RoamView } from './sceneTypes';
import { withPrompt } from './sim/interact';
import { POINTS } from './sim/layout';
import { groundHeight } from './sim/terrain';
import type { RoamSnapshot } from './sim/types';
import { createRoam } from './sim/world';

export type StoryBasinVisit = {
  snapshot: RoamSnapshot;
  camera: CameraControls;
  view: RoamView;
};

export function createStoryBasinVisit(view: RoamView = 'perspective'): StoryBasinVisit {
  const camera = createCameraControls();
  camera.setView(view);
  const snapshot = createRoam('settlement', { marketGate: true });
  return { snapshot, camera, view };
}

export function parkBasinVisit(visit: StoryBasinVisit, snapshot: RoamSnapshot, view: RoamView) {
  const { x, z } = POINTS.spawn;
  visit.snapshot = withPrompt({
    ...snapshot,
    marketGate: 'open',
    player: { ...snapshot.player, x, z, y: groundHeight(x, z), yaw: Math.PI, speed: 0, gait: 'idle' },
  });
  visit.view = view;
}
