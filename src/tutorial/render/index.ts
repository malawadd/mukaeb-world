import '@pixi/3d/webgl';
import { Camera3D, PointLight, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../../character/appearance';
import { getClip } from '../../character/animations/catalog';
import { sampleConversation } from '../../character/animations/conversation';
import { sampleClip } from '../../character/animations/model';
import { avatarScale } from '../../free-roam/renderers/avatarPose';
import { makeMeshBatches } from '../../free-roam/renderers/meshBatches';
import { makePerformer } from '../../origin/character/rigs';
import { createSurface } from '../../playground/renderers/surface';
import { shadowBias, worldPasses } from '../../playground/renderers/worldLight';
import type { RendererCallbacks } from '../../playground/renderers/types';
import { tutorialPlayback, type TutorialState } from '../sim';
import type { TutorialActorId } from '../sim/types';
import { makeTutorialCamera, type TutorialRenderFrame, type TutorialView } from './camera';
import { trainingCues } from './cues';
import { homesteadSky, makeHomesteadSet } from './homestead';
import { shadow, trainingTargets } from './trainingArt';

export { tutorialMove, type TutorialRenderFrame, type TutorialView } from './camera';

export type TutorialRenderer = {
  draw(state: TutorialState, frame: TutorialRenderFrame): void;
  destroy(): void;
};

const slash = getClip('sword-slash-out')!;
const actorStyle = { player: 'bright', father: 'steady', mother: 'warm' } as const;
const actorSeed = { player: 1, father: 5, mother: 9 };

function actorPose(state: TutorialState, actor: TutorialActorId, frame: TutorialRenderFrame) {
  if (actor === 'father' && frame.demonstration !== undefined && frame.demonstration < .5) {
    const sample = frame.reducedMotion ? 10 : Math.min(slash.frames, frame.demonstration / .42 * slash.frames);
    return { pose: sampleClip(slash, sample) };
  }
  const presentation = frame.presentation;
  if (presentation && (presentation.dialogue || state.stage === 'complete' || (state.defeated && actor !== 'player'))) {
    const speaker = state.lesson === 'sword' ? 'father' : 'mother';
    const line = presentation.dialogue?.line;
    const age = presentation.dialogue?.seconds ?? 0;
    const demonstrationLead = line?.id === 'dad-demonstration' ? .5 : 0;
    const role = line && actor === speaker ? 'speak' : line && actor === 'player' ? 'listen' : 'idle';
    return { pose: sampleConversation({ seconds: presentation.seconds, lineSeconds: Math.max(0, age - demonstrationLead),
      text: line?.text, role, intent: line?.intent, style: role === 'speak' ? line?.style : actorStyle[actor],
      seed: actorSeed[actor], reducedMotion: frame.reducedMotion }) };
  }
  const { clip, at } = tutorialPlayback(state, actor, frame.reducedMotion);
  return { pose: sampleClip(clip, at), yaw: clip.id === 'flinch' ? state[actor].hitYaw : undefined };
}

function drawActor(performance: ReturnType<typeof makePerformer>, state: TutorialState, id: TutorialActorId,
  scale: number, yaw: number, frame: TutorialRenderFrame) {
  const { x, y, z } = state[id];
  const act = actorPose(state, id, frame);
  performance.draw({ point: [x, y, z], scale, yaw: act.yaw ?? yaw }, act.pose);
}

export async function mountTutorialRenderer(
  host: HTMLElement, appearance: MukaebAppearance, projection: TutorialView, callbacks: RendererCallbacks,
): Promise<TutorialRenderer> {
  const surface = await createSurface(host, callbacks, { background: 0xe5bd92, world: '3d' });
  const owned: (() => void)[] = [surface.destroy];
  function destroy() {
    while (owned.length) owned.pop()?.();
  }

  try {
    const sky = homesteadSky(1);
    const camera = new Camera3D({ mode: projection === 'overhead' ? 'orthographic' : 'perspective', near: .08, far: 145 });
    const view = new View3D({
      camera, autoResize: true, cull: 'cpu', background: sky.background, environment: sky.environment,
      passes: worldPasses(surface.enhanced, projection !== 'overhead', surface.settings), shadowQuality: surface.shadowQuality, shadowFilter: surface.shadowFilter,
      fog: { type: 'linear', color: 0xc1c5cb, near: 31, far: 91 },
    });
    surface.app.stage.addChild(view);
    surface.app.stage.eventMode = 'none';
    const root = view.root;
    const scene = makeHomesteadSet(root, { cutaway: projection === 'overhead',
      castShadow: surface.castShadow, bias: shadowBias(surface.shadowQuality, surface.shadowFilter), enhanced: surface.settings.materials });
    owned.push(scene.destroy);
    const resources = makeMeshBatches({ enhanced: surface.settings.materials });
    owned.push(resources.destroy);
    const active = resources.dynamicCubes(root);
    owned.push(active.destroy);

    const player = makePerformer('adult', appearance, { equipment: true });
    owned.push(player.destroy);
    const father = makePerformer('father', appearance, { equipment: true });
    owned.push(father.destroy);
    const mother = makePerformer('mother', appearance);
    owned.push(mother.destroy);
    root.addChild(player.root, father.root, mother.root);

    const practiceLight = new PointLight({ color: 0xffc27c, intensity: 0, range: 2, radius: .29 });
    root.addChild(practiceLight);
    const frameCamera = makeTutorialCamera(camera, projection);
    return {
      draw(state, frame) {
        surface.draw(() => {
          const { mentorYaw, obscuredByPlayer } = frameCamera(state, frame, surface.size.width, surface.size.height);
          player.root.visible = !obscuredByPlayer;
          drawActor(player, state, 'player', avatarScale, state.player.yaw, frame);
          drawActor(father, state, 'father', .76, state.lesson === 'sword' ? mentorYaw : state.father.yaw, frame);
          drawActor(mother, state, 'mother', .71, state.lesson === 'magic' ? mentorYaw : state.mother.yaw, frame);
          scene.draw({ seconds: frame.presentation?.seconds ?? state.tick / 60, daylight: 1, lanternLit: true,
            reducedMotion: frame.reducedMotion, eye: camera.position, player: state.player });
          const lantern = state.targets.lantern;
          practiceLight.position.set(lantern.x, lantern.y + 1.18, lantern.z);
          practiceLight.intensity = lantern.active && lantern.lit ? .83 : 0;
          active.draw([
            ...(!obscuredByPlayer ? shadow(state.player, .94) : []), ...shadow(state.father, .77), ...shadow(state.mother, .71),
            ...trainingTargets(state), ...trainingCues(state, frame, mentorYaw),
          ]);
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
