import '@pixi/3d/webgl';
import { Box, Camera3D, DirectionalLight, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../../character/appearance';
import { keeperDialogue } from '../dialogue';
import { LEVEL } from '../world';
import {
  actionReach, cubeTransform, guideAppearance, guideScale, guideYaw, objective, playerScale, poseMode, positionConversationRig,
  positionRig, prepareConversationRig,
} from './actors';
import { createScenery, markerHeights } from './perspectiveScenery';
import { desertSky } from './desertSky';
import { createNativeRig } from './pixiRig';
import { createSurface } from './surface';
import { shadowBias, worldPasses } from './worldLight';
import type { RendererCallbacks, SceneRenderer } from './types';

export async function mount(host: HTMLElement, appearance: MukaebAppearance, callbacks: RendererCallbacks): Promise<SceneRenderer> {
  const surface = await createSurface(host, callbacks, { world: '3d' });
  let scenery: ReturnType<typeof createScenery> | undefined;
  let dome: ReturnType<typeof desertSky> | undefined;
  let avatarRig: ReturnType<typeof createNativeRig> | undefined;
  let guideRig: ReturnType<typeof createNativeRig> | undefined;
  const destroy = () => {
    avatarRig?.destroy();
    guideRig?.destroy();
    dome?.destroy();
    dome = undefined;
    surface.destroy();
    scenery?.destroy();
    avatarRig = undefined;
    guideRig = undefined;
    scenery = undefined;
  };
  try {
    const camera = new Camera3D({ fov: 53, near: .12, far: 105 });
    const view = new View3D({
      camera, autoResize: true, background: surface.enhanced ? null : { skyColor: 0x52bce8, groundColor: 0xffddaa },
      passes: worldPasses(surface.enhanced, true, surface.settings), shadowQuality: surface.shadowQuality, shadowFilter: surface.shadowFilter,
      environment: { skyColor: 0xbad9ff, groundColor: 0xe7b1a4, intensity: .71 },
      fog: { type: 'linear', color: 0xd3c8da, near: 24, far: 71 },
      cull: 'cpu',
    });
    surface.app.stage.addChild(view);
    surface.app.stage.eventMode = 'none';
    const sun = new DirectionalLight({ color: 0xffe4bf, intensity: 3.10, castShadow: surface.castShadow,
      shadow: { bounds: Box.fromCenterSize({ x: 0, y: 3, z: -2 }, { x: 40, y: 16, z: 44 }), bias: shadowBias(surface.shadowQuality, surface.shadowFilter) } });
    sun.position.set(14, 18, -9);
    sun.lookAt({ x: 0, y: 0, z: 0 });
    view.root.addChild(sun);
    if (surface.enhanced) dome = desertSky(view);
    const set = scenery = createScenery(view.root, surface.settings.materials, surface.castShadow);
    const avatar = avatarRig = createNativeRig(appearance, prepareConversationRig);
    const guide = guideRig = createNativeRig(guideAppearance, prepareConversationRig);
    avatar.root.scale.set(playerScale);
    guide.root.scale.set(guideScale);
    view.root.addChild(avatar.root, guide.root);
    const playerShadow = set.shadow(.73);
    const guideShadow = set.shadow(.67);
    guideShadow.position.set(LEVEL.guide.x + .13, .114, LEVEL.guide.z + .13);
    let timeBefore: number | undefined;
    let gateLift = 0;
    let followX = 0, followZ = 0, rise = 0;
    return {
      draw(state, frame) {
        surface.draw(() => {
          const time = frame.elapsed;
          const dt = timeBefore === undefined ? 1 / 60 : Math.max(0, Math.min(.1, time - timeBefore));
          const immediate = frame.reducedMotion || timeBefore === undefined || time < timeBefore;
          timeBefore = time;
          const easing = immediate ? 1 : 1 - Math.exp(-6.2 * dt);
          const { player } = state;
          followX += (player.x - followX) * easing;
          followZ += (player.z - followZ) * easing;
          const afterGate = state.gateOpen ? Math.min(1, Math.max(0, (-player.z - 7.2) / 3)) : 0;
          rise += (afterGate - rise) * easing;
          const narrow = surface.size.width / surface.size.height < 1;
          camera.fov = narrow ? 60 : 53;
          camera.position.set(followX + .83, 7.4 - rise * 1.9, followZ + 11.6 - rise * 8.7);
          dome?.follow();
          camera.lookAt({ x: followX - .03, y: 1.19, z: followZ - (narrow ? 2.9 : 4.1) + rise * (narrow ? 2.2 : 3.4) });

          const seconds = frame.conversation ?? 0;
          if (state.dialogue) {
            positionConversationRig(avatar.rig, { role: 'listen', seconds, reducedMotion: frame.reducedMotion, holding: state.cube === 'held' });
            positionConversationRig(guide.rig, { role: 'speak', seconds, lineSeconds: seconds, reducedMotion: frame.reducedMotion,
              text: keeperDialogue, style: 'steady', intent: 'explain' });
          } else {
            positionRig(avatar.rig, poseMode(state), time, frame.reducedMotion, actionReach(state));
            positionRig(guide.rig, state.prompt === 'guide' ? 'wave' : 'idle', time, frame.reducedMotion);
          }
          avatar.root.position.set(player.x, 0, player.z);
          avatar.root.rotation.y = state.complete ? .18 : player.yaw;
          avatar.sync();
          playerShadow.position.set(player.x + .12, .029, player.z + .14);
          guide.root.position.set(LEVEL.guide.x, .104, LEVEL.guide.z);
          guide.root.rotation.y = guideYaw(state);
          guide.sync();

          const cube = cubeTransform(state, frame);
          set.sunCube.position.set(cube.x, cube.y, cube.z);
          set.sunCube.rotation.y = cube.angle;
          gateLift += ((state.gateOpen ? 1 : 0) - gateLift) * (immediate ? 1 : Math.min(1, dt * 5));
          set.gatePanel.y = gateLift * 3.5;
          set.gatePanel.scale.y = 1 - gateLift * .9;
          set.gatePanel.visible = gateLift < .985;

          const target = state.prompt ?? objective(state);
          set.pin.visible = !state.dialogue && !state.action && Boolean(target);
          if (target) {
            const pulse = frame.reducedMotion ? 0 : Math.sin(time * 3.2) * .14;
            const point = LEVEL[target];
            set.pin.position.set(point.x, markerHeights[target] + pulse, point.z);
          }
          const sparks = set.sparks;
          sparks.forEach((spark, i) => {
            if (state.complete) {
              spark.visible = true;
              const angle = i * Math.PI / 6 + (frame.reducedMotion ? 0 : time * .72);
              spark.position.set(player.x + Math.cos(angle) * 1.2,
                2.71 + Math.sin(angle * 2) * .43, player.z + Math.sin(angle) * 1.2);
              return;
            }
            if (state.gateOpen && i >= 6) {
              spark.visible = true;
              const angle = i * Math.PI / 3 + (frame.reducedMotion ? 0 : time * .39);
              spark.position.set(LEVEL.overlook.x + Math.cos(angle) * 1.04,
                .46 + Math.sin(angle) * .12, LEVEL.overlook.z + Math.sin(angle) * .69);
              return;
            }
            spark.visible = i < 4 && state.cube !== 'socket';
            const angle = i * Math.PI / 2 + (frame.reducedMotion ? .3 : time * 1.47);
            spark.position.set(cube.x + Math.cos(angle) * .52, cube.y + Math.sin(angle * 2 + i) * .24,
              cube.z + Math.sin(angle) * .52);
          });
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
