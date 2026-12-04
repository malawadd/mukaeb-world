import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { MukaebAppearance } from '../appearance';
import { createMukaeb } from '../rig/character';
import { disposeTree } from '../rig/geometry';
import { actorSampleFrames, CAMERA_ELEVATION, CAMERA_TARGET_Y, CAMERA_WORLD_HEIGHT, CELL, directionYaw, PAGE_ROWS } from './framing';
import { sampleClip, type Clip } from './model';
import { attachAnimationRig } from './rig';

export * from './framing';

export function createAnimationBaker(appearance: MukaebAppearance) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const key = new DirectionalLight(0xffe5ca, 2.4);
  key.position.set(-3, 6, 4);
  const fill = new DirectionalLight(0xd6eefa, .9);
  fill.position.set(4, 3, -4);
  scene.add(new AmbientLight(0xffeee0, 1.22), key, fill);
  const half = CAMERA_WORLD_HEIGHT / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, .1, 24);
  camera.position.set(0, CAMERA_TARGET_Y + Math.sin(CAMERA_ELEVATION) * 7, Math.cos(CAMERA_ELEVATION) * 7);
  camera.lookAt(0, CAMERA_TARGET_Y, 0);
  const rig = createMukaeb(appearance);
  const animation = attachAnimationRig(rig);
  scene.add(rig.root);
  let destroyed = false;

  return {
    bakeActorPage(clip: Clip, firstSampleIndex: number, directions: readonly number[]) {
      if (destroyed) throw new Error('Animation baker has been disposed');
      const frames = actorSampleFrames(clip).slice(firstSampleIndex, firstSampleIndex + PAGE_ROWS);
      if (!frames.length || !directions.length) throw new Error('Animation atlas page is empty');
      const canvas = document.createElement('canvas');
      canvas.width = directions.length * CELL;
      canvas.height = frames.length * CELL;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D unavailable');
      renderer.setSize(canvas.width, canvas.height, false);
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);
      for (const [row, frame] of frames.entries()) {
        const pose = sampleClip(clip, frame);
        if (pose.hidden) continue;
        animation.apply(pose);
        for (const [column, direction] of directions.entries()) {
          rig.root.rotation.y = directionYaw(direction);
          const x = column * CELL, y = canvas.height - (row + 1) * CELL;
          renderer.setViewport(x, y, CELL, CELL);
          renderer.setScissor(x, y, CELL, CELL);
          renderer.render(scene, camera);
        }
      }
      context.drawImage(renderer.domElement, 0, 0);
      return canvas;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      disposeTree(rig.root);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
