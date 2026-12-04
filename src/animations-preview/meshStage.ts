import '@pixi/3d/webgl';
import { Camera3D, DirectionalLight, View3D } from '@pixi/3d';
import { CAMERA_ELEVATION, CAMERA_TARGET_Y, CAMERA_WORLD_HEIGHT, directionYaw } from '../character/animations/framing';
import { sampleClip } from '../character/animations/model';
import { attachAnimationRig } from '../character/animations/rig';
import { createNativeRig } from '../playground/renderers/pixiRig';
import { createSurface } from '../playground/renderers/surface';
import { createEffectLayer, createStageFloor, stageLayout } from './stageDrawing';
import type { MountPreview } from './stageTypes';

export const mount: MountPreview = async (host, appearance, onUnavailable) => {
  const surface = await createSurface(host, { onUnavailable }, { background: 0, backgroundAlpha: 0 });
  let avatar: ReturnType<typeof createNativeRig> | undefined;
  let overlay: ReturnType<typeof createEffectLayer> | undefined;

  function destroy() {
    avatar?.destroy();
    overlay?.destroy();
    surface.destroy();
  }

  try {
    const camera = new Camera3D({ mode: 'orthographic', near: .1, far: 24 });
    camera.position.set(0, CAMERA_TARGET_Y + Math.sin(CAMERA_ELEVATION) * 7, Math.cos(CAMERA_ELEVATION) * 7);
    camera.lookAt({ x: 0, y: CAMERA_TARGET_Y, z: 0 });
    const view = new View3D({
      camera, autoResize: true, background: null, toneMapping: 'none', cull: 'off',
      environment: { skyColor: 0xffeedb, groundColor: 0x8cbcb0, intensity: .93 },
    });
    const sun = new DirectionalLight({ color: 0xffecd5, intensity: 2.1 });
    sun.position.set(-4, 7, 5);
    sun.lookAt({ x: 0, y: 0, z: 0 });
    let animation: ReturnType<typeof attachAnimationRig> | undefined;
    const native = avatar = createNativeRig(appearance, (rig) => { animation = attachAnimationRig(rig); });
    const animator = animation;
    if (!animator) throw new Error('Could not attach the animation rig.');
    const floor = createStageFloor();
    const effect = overlay = createEffectLayer();
    surface.app.stage.addChild(floor.graphics, view, effect.sprite);
    view.root.addChild(sun, native.root);
    return {
      draw(state) {
        surface.draw(() => {
          const { width, height } = surface.size;
          const layout = stageLayout(width, height);
          camera.orthographicSize = CAMERA_WORLD_HEIGHT / 2 * width / layout.cellSize;
          floor.draw(layout);
          animator.apply(sampleClip(state.clip, state.frame));
          native.root.rotation.y = directionYaw(state.direction);
          native.sync();
          effect.draw(state, layout);
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
