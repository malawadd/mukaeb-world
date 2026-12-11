import '@pixi/3d/webgl';
import { Camera3D, DirectionalLight, View3D } from '@pixi/3d';
import { Graphics } from 'pixi.js';
import { effectLayer } from '../../vfx/pixiLight';
import { attachAnimationRig } from '../../character/animations/rig';
import { CAMERA_ELEVATION, directionYaw } from '../../character/animations/framing';
import { createNativeObject, createNativeRig } from '../../playground/renderers/pixiRig';
import { createSurface } from '../../playground/renderers/surface';
import { creatureClip, speciesCatalog } from '../catalog';
import { stagePosition, type StageActor } from '../encounterModel';
import { sampleClip } from '../model';
import { buildProp } from './props';
import { paintEffects, paintFloor, paintGroundEffects, stageLayout, type Mount } from './stage';
import { makeWarden, poseWarden } from '../../vfx/warden';
import { dressTraveler, travelerLook, travelerPose } from './traveler';

type Native = ReturnType<typeof createNativeObject>;
type ActorObject = Native & { pose(actor: StageActor): void; key: string };

export const mount: Mount = async (host, appearance, onUnavailable) => {
  const surface = await createSurface(host, { onUnavailable }, { background: 0, backgroundAlpha: 0 });
  const actors = new Map<string, ActorObject>();
  const props = new Map<string, Native>();
  const floor = new Graphics(), groundEffects = effectLayer(), effects = effectLayer();

  function buildActor({ species, wardrobe }: StageActor, look: typeof appearance, key: string): ActorObject {
    if (species === 'traveler') {
      let animation: ReturnType<typeof attachAnimationRig> | undefined;
      const native = createNativeRig(look, (rig) => {
        dressTraveler(rig, wardrobe);
        animation = attachAnimationRig(rig);
      });
      return { ...native, key, pose(actor) {
        animation!.apply(travelerPose(actor));
      } };
    }
    if (species === 'warden') {
      const rig = makeWarden();
      return { ...createNativeObject(rig.root), key, pose(actor) { poseWarden(rig, actor.clip, actor.frame); } };
    }
    const rig = speciesCatalog[species].createRig();
    const native = createNativeObject(rig.root);
    return { ...native, key, pose(actor) { rig.apply(sampleClip(creatureClip(species, actor.clip), actor.frame)); } };
  }

  function destroy() {
    actors.forEach((actor) => actor.destroy());
    props.forEach((prop) => prop.destroy());
    surface.destroy();
  }

  try {
    const camera = new Camera3D({ mode: 'orthographic', near: .1, far: 32 });
    const view = new View3D({
      camera, autoResize: true, background: null, toneMapping: 'none', cull: 'off',
      environment: { skyColor: 0xffeee0, groundColor: 0x8cbcb0, intensity: .96 },
    });
    const sun = new DirectionalLight({ color: 0xffecd5, intensity: 2.05 });
    sun.position.set(-3, 6, 4);
    sun.lookAt({ x: 0, y: 0, z: 0 });
    view.root.addChild(sun);
    surface.app.stage.addChild(floor, groundEffects.root, view, effects.root);
    return {
      draw(frame) {
        surface.draw(() => {
          const { width, height } = surface.size;
          const y = frame.view.targetY;
          const layout = stageLayout(width, height, frame);
          const elevation = frame.view.elevation ?? CAMERA_ELEVATION;
          camera.position.set(0, y + Math.sin(elevation) * 10, Math.cos(elevation) * 10);
          camera.lookAt({ x: 0, y, z: 0 });
          camera.orthographicSize = width / layout.units / 2;
          paintFloor(floor, frame, layout);
          paintGroundEffects(groundEffects, frame, layout);
          const present = new Set<string>();
          for (const actor of frame.actors) {
            const { key, look } = actor.species === 'traveler' ? travelerLook(actor, appearance)
              : { key: actor.species, look: appearance };
            let mesh = actors.get(actor.id);
            if (mesh?.key !== key) {
              mesh?.destroy();
              mesh = buildActor(actor, look, key);
              actors.set(actor.id, mesh);
              view.root.addChild(mesh.root);
            }
            mesh.pose(actor);
            mesh.root.position.set(...stagePosition(actor.position, frame));
            mesh.root.rotation.y = directionYaw(actor.direction + frame.direction);
            mesh.root.scale.set(actor.scale ?? 1);
            mesh.sync();
            present.add(actor.id);
          }
          for (const [id, actor] of actors) {
            if (present.has(id)) continue;
            actor.destroy();
            actors.delete(id);
          }
          const placed = new Set<string>();
          frame.props.forEach((prop, index) => {
            const id = `${index}:${prop.kind}`;
            let mesh = props.get(id);
            if (!mesh) {
              mesh = createNativeObject(buildProp(prop.kind));
              props.set(id, mesh);
              view.root.addChild(mesh.root);
            }
            mesh.root.position.set(...stagePosition(prop.position, frame));
            mesh.root.rotation.y = directionYaw((prop.direction ?? 0) + frame.direction);
            mesh.sync();
            placed.add(id);
          });
          for (const [id, prop] of props) {
            if (placed.has(id)) continue;
            prop.destroy();
            props.delete(id);
          }
          paintEffects(effects, frame, layout);
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
