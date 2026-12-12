import '@pixi/3d/webgl';
import { Camera3D, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../character/appearance';
import { createSurface } from '../playground/renderers/surface';
import { worldPasses } from '../playground/renderers/worldLight';
import { originCamera } from './camera';
import { makeChildAvatar, makeOriginCharacters, makeYardParents } from './character';
import type { ChildhoodConversation } from './childhoodDialogue';
import { originSkyAt, makeOriginSet } from './set/originSet';
import { makeOriginAnimatic } from './originAnimatic';

type Point = { x: number; y: number; z: number };
type ChildhoodFrame = { x: number; z: number; yaw: number; moving: boolean; holding: boolean; elapsed: number; conversation?: ChildhoodConversation };

async function setup(host: HTMLElement, onUnavailable: () => void) {
  const surface = await createSurface(host, { onUnavailable }, { background: 0x17263b, world: '3d' });
  try {
    const camera = new Camera3D({ fov: 45, near: .06, far: 120 });
    const twilight = originSkyAt(0);
    const view = new View3D({ camera, autoResize: true, cull: 'cpu', passes: worldPasses(surface.enhanced, true, surface.settings),
      background: twilight.background, environment: twilight.environment });
    surface.app.stage.addChild(view);
    const scene = makeOriginSet(view.root, surface.settings.materials);
    function style(daylight: number) {
      const next = originSkyAt(daylight);
      view.background = next.background;
      view.environment = next.environment;
    }
    return { surface, camera, view, scene, style };
  } catch (error) {
    surface.destroy();
    throw error;
  }
}

export async function mountOrigin(host: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void, animatic: boolean, grewUp = false) {
  const stage = await setup(host, onUnavailable);
  const { surface, camera, view, scene, style } = stage;
  let cast: ReturnType<typeof makeOriginCharacters> | ReturnType<typeof makeOriginAnimatic> | undefined;
  let previousDaylight = -1;

  function destroy() {
    cast?.destroy();
    scene.destroy();
    surface.destroy();
  }

  try {
    cast = animatic ? makeOriginAnimatic() : makeOriginCharacters(appearance, grewUp);
    for (const object of cast.objects) view.root.addChild(object);
    return {
      draw(seconds: number, reducedMotion: boolean) {
        surface.draw(() => {
          const { eye, target, fov } = originCamera(seconds, surface.size.width / surface.size.height, reducedMotion, grewUp);
          camera.position.set(...eye);
          camera.lookAt({ x: target[0], y: target[1], z: target[2] });
          camera.fov = fov;
          const daylight = Number(seconds >= 55);
          if (daylight !== previousDaylight) { style(daylight); previousDaylight = daylight; }
          const lantern = cast?.draw(seconds, reducedMotion);
          const lanternPosition = lantern ? { x: lantern[0], y: lantern[1], z: lantern[2] } : undefined;
          scene.draw({ seconds, reducedMotion, daylight, lanternLit: !!lantern, lanternPosition });
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}

export async function mountChildhood(host: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void) {
  const { surface, camera, view, scene, style } = await setup(host, onUnavailable);
  let child: ReturnType<typeof makeChildAvatar> | undefined;
  let parents: ReturnType<typeof makeYardParents> | undefined;

  function destroy() {
    child?.destroy();
    parents?.destroy();
    scene.destroy();
    surface.destroy();
  }

  try {
    child = makeChildAvatar(appearance);
    parents = makeYardParents(appearance);
    view.root.addChild(child.root, ...parents.objects);
    style(1);
    return {
      draw(frame: ChildhoodFrame, lantern: Point, lanternLit: boolean, reducedMotion: boolean) {
        surface.draw(() => {
          // The doorway stays behind the child as the courtyard opens ahead.
          const { x, z, elapsed } = frame;
          camera.position.set(x + 2.65, 4.75, z + 6.35);
          camera.lookAt({ x, y: .60, z: z + .36 });
          camera.fov = surface.size.width < surface.size.height ? 50 : 38;
          const grip = child?.draw({ ...frame, reducedMotion });
          parents?.draw(elapsed, reducedMotion, frame);
          const lanternPosition = grip && frame.holding ? { x: grip[0], y: grip[1], z: grip[2] } : lantern;
          scene.draw({ seconds: elapsed, reducedMotion, daylight: 1, lanternLit, lanternPosition });
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
