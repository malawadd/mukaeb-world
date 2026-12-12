import '@pixi/3d/webgl';
import { Box, Camera3D, CylinderGeometry, DirectionalLight, FlatMaterial, Mesh3D, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../../character/appearance';
import type { GearId } from '../../dungeons/catalog';
import { attachTraveler } from '../../free-roam/renderers/travelerGear';
import { avatarScale } from '../../free-roam/renderers/avatarPose';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import { makeMeshBatches } from '../../free-roam/renderers/meshBatches';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import { paintWindframe } from '../../free-roam/renderers/vehicleArt';
import type { Player, Position } from '../../free-roam/sim/types';
import { desertSky } from '../../playground/renderers/desertSky';
import { createNativeRig } from '../../playground/renderers/pixiRig';
import { createSurface } from '../../playground/renderers/surface';
import { outdoorShadow, shadowBias, worldPasses } from '../../playground/renderers/worldLight';
import type { SpringFrame, SpringRenderer, SpringScenery } from '../rendererTypes';
import { springPlayback } from './playback';
import { mountStructureShadows } from './structureShadows';
import { springSun } from './surfaceArt';
import { mountSurfaceMeshes } from './surfaceMesh';
import { makeSpringTexture } from './springTextures';

const sky = 0x239bdb;
const clipFov = 62;
const gateOverhead = new Set(['spring-arrival-arch', 'spring-arrival-cornice', 'hollow-west-recess', 'hollow-east-recess',
  'spring-threadglass-west-gate-arch', 'spring-threadglass-east-gate-arch', 'spring-common-draw-prime-gate-arch',
  'spring-common-draw-shares-gate-arch']);

function mix(from: Position, to: Position, fraction: number): Position {
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction, z: from.z + (to.z - from.z) * fraction };
}

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function gateOpacity(group: PropGroup, player: Player, eye: Position) {
  const cutaway = group.cutaway;
  if (!cutaway) return 1;
  // Fade the overhead stone while the player crosses and the camera boom still trails outside.
  const body = 1 - ease((player.z - group.z + .65) / 1.8);
  const boom = ease((eye.z - group.z + cutaway.depth * .5 + .7) / .9);
  const below = 1 - ease((player.y - cutaway.bottom + .60) / 1.30);
  const span = eye.z - player.z;
  const crossing = span > .01 ? Math.max(0, Math.min(1, (group.z - player.z) / span)) : 0;
  const drift = Math.abs(player.x + (eye.x - player.x) * crossing - group.x);
  const opening = 1 - ease((drift - cutaway.width * .5 + .4) / 1.1);
  return 1 - body * boom * below * opening;
}

function safeDistance(scene: SpringScenery, origin: Position, end: Position) {
  const samples = Math.ceil(Math.hypot(end.x - origin.x, end.y - origin.y, end.z - origin.z) * 3);
  for (let i = 1; i <= samples; i++) {
    const at = mix(origin, end, i / samples);
    if (at.y < scene.heightAt(at.x, at.z) + .28 || scene.blocked({ ...at, y: at.y - .2 }, .22, .44)) {
      return Math.max(.015, (i - 1) / samples);
    }
  }
  return 1;
}

function orbitFor(scene: SpringScenery) {
  let current: Position | undefined;
  let arm = 1;
  let lift = 0;
  let interior = 0;
  let previous = 0;
  let recenter: number | undefined;
  const roofs = scene.art.filter((group) => (group.roof || group.id.endsWith('-roof')) && group.cutaway);
  return (player: Player, frame: SpringFrame) => {
    const { yaw = 0, pitch = .53, zoom = 1, recenter: nextCenter } = frame.camera ?? {};
    const elapsed = Math.max(0, Math.min(.1, frame.elapsed - previous));
    const snap = !current || frame.reducedMotion || recenter !== nextCenter || frame.elapsed < previous;
    const aim = frame.workFocus;
    const at = aim ?? { x: player.x, y: player.y, z: player.z };
    current = snap || !current ? at : mix(current, at, 1 - Math.exp(-12 * elapsed));
    current.y = Math.max(current.y, scene.heightAt(current.x, current.z));
    previous = frame.elapsed;
    recenter = nextCenter;
    const altitude = Math.max(0, player.y - scene.heightAt(player.x, player.z));
    const reach = ((aim ? 7.6 : scene.interior ? 8.3 : 10.4) + Math.min(10, altitude * .26)) * zoom;
    const vx = Math.sin(yaw), vz = Math.cos(yaw);
    const tilt = Math.max(.13, Math.min(1.19, pitch));
    const pivot = { ...current, y: current.y + 1.55 };
    const boom = (angle: number) => ({ x: pivot.x + vx * Math.cos(angle) * reach, y: pivot.y + Math.sin(angle) * reach,
      z: pivot.z + vz * Math.cos(angle) * reach });
    let ideal = boom(tilt);
    let clear = safeDistance(scene, pivot, ideal);
    const tight = clear * reach < 3.15;
    lift = tight ? 1 : snap ? 0 : lift * Math.exp(-8.5 * elapsed);
    if (lift > .025) {
      const raised = boom(tilt + (1.39 - tilt) * lift);
      const overheadClear = safeDistance(scene, pivot, raised);
      if (overheadClear >= clear || !tight) { ideal = raised; clear = overheadClear; }
    }
    arm = snap || clear < arm ? clear : arm + (clear - arm) * (1 - Math.exp(-7 * elapsed));
    const position = mix(pivot, ideal, arm);
    const indoors = roofs.some(({ x, z, cutaway }) => cutaway && player.y + 1.35 < cutaway.bottom
      && Math.abs(player.x - x) < cutaway.width * .5 && Math.abs(player.z - z) < cutaway.depth * .5);
    interior += (Number(indoors) - interior) * (snap ? 1 : 1 - Math.exp(-8 * elapsed));
    const ahead = ((aim ? .6 : scene.interior ? 3.6 : 4.6) - interior * 2.9) * Math.max(.55, Math.sqrt(zoom));
    const eyeHeight = scene.interior ? 1.45 : .67;
    const target = { x: pivot.x - vx * ahead, z: pivot.z - vz * ahead,
      y: aim ? current.y + .68 : pivot.y + eyeHeight - interior * 1.1 - Math.min(6, altitude * .16) };
    return { position, target, fov: clipFov + interior * 6 };
  };
}

export async function mount(host: HTMLElement, appearance: MukaebAppearance, scene: SpringScenery, onUnavailable: () => void,
  gear: GearId = 'bare'): Promise<SpringRenderer> {
  const room = scene.interior;
  const surface = await createSurface(host, { onUnavailable }, { background: room?.background ?? sky, world: '3d' });
  const { enhanced } = surface;
  const release: (() => void)[] = [];
  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const clean of release.reverse()) clean();
    surface.destroy();
  }

  try {
    const camera = new Camera3D({ fov: clipFov, near: .1, far: 235 });
    const view = new View3D({
      camera, autoResize: true, cull: 'cpu',
      background: room?.background ?? (enhanced ? null : { skyColor: sky, groundColor: 0xffddbb }),
      passes: worldPasses(enhanced, true, surface.settings),
      environment: { skyColor: room?.fill ?? 0xb4d8ff, groundColor: room?.tint ?? 0xe9b7aa, intensity: room ? 1.2 : .68 },
      fog: { type: 'linear', color: room?.background ?? 0xb7d5ea, near: room ? 25 : 48, far: room ? 59 : 195 },
      shadowQuality: surface.shadowQuality,
      shadowFilter: surface.shadowFilter,
    });
    surface.app.stage.addChild(view);
    surface.app.stage.eventMode = 'none';
    const dome = room || !enhanced ? undefined : desertSky(view);
    if (dome) release.push(dome.destroy);
    const sun = new DirectionalLight({ color: room?.sun ?? 0xffebcf, intensity: room ? 1.10 : 3.22, castShadow: surface.castShadow,
      shadow: room ? { bounds: Box.fromCenterSize({ x: 0, y: 6, z: 0 }, { x: 48, y: 24, z: 44 }),
        bias: shadowBias(surface.shadowQuality, surface.shadowFilter) } : outdoorShadow(surface.shadowQuality, surface.shadowFilter) });
    sun.position.set(springSun.x, springSun.y, springSun.z);
    sun.lookAt({ x: 0, y: 0, z: 0 });
    view.root.addChild(sun);
    const meshes = makeMeshBatches({ createTexture: makeSpringTexture, shadows: surface.castShadow ? 'actors' : undefined, enhanced: surface.settings.materials });
    release.push(meshes.destroy);
    release.push(meshes.tileMesh(view.root, scene.tiles, scene.heightAt));
    release.push(mountSurfaceMeshes(view.root, scene.surfaces ?? [], surface.settings.materials ? meshes.water : undefined));
    if (surface.castShadow) release.push(mountStructureShadows(view.root, scene.art, new Set(scene.surfaces?.map(({ id }) => id))));
    release.push(meshes.staticCubes(view.root, scene.art.flatMap((group) => gateOverhead.has(group.id) ? [] : group.boxes)));
    const gate = scene.art.filter(({ id }) => gateOverhead.has(id)).map((group) => {
      const batch = meshes.staticCubes(view.root, group.boxes, 'blend');
      release.push(batch);
      return { group, batch };
    });
    const moving = meshes.dynamicCubes(view.root);
    release.push(moving.destroy);
    let rigMotion: ReturnType<typeof attachTraveler> | undefined;
    const avatar = createNativeRig(appearance, (rig) => { rigMotion = attachTraveler(rig, gear); });
    avatar.root.scale.set(avatarScale);
    view.root.addChild(avatar.root);
    release.push(avatar.destroy);

    const geometry = new CylinderGeometry({ radiusTop: 1, radiusBottom: 1, height: 1, radialSegments: 18 });
    const shadowMaterial = new FlatMaterial({ baseColor: 0x634a42, alpha: .28, alphaMode: 'blend' });
    const shadow = new Mesh3D({ geometry, material: shadowMaterial, castShadow: false, receiveShadow: false });
    view.root.addChild(shadow);
    release.push(() => { shadow.destroy(); geometry.destroy(); shadowMaterial.destroy(); });

    const orbit = orbitFor(scene);
    return {
      draw(player, frame, effects) {
        surface.draw(() => {
          const shot = frame.shotCamera ?? orbit(player, frame);
          const portrait = surface.size.width < surface.size.height && !room && !frame.shotCamera && !frame.workFocus;
          camera.fov = shot.fov + (portrait ? 12 : 0);
          camera.position.set(shot.position.x, shot.position.y, shot.position.z);
          camera.lookAt(shot.target);
          dome?.follow();
          for (const { group, batch } of gate) batch.opacity(gateOpacity(group, player, shot.position));
          const ground = scene.heightAt(player.x, player.z);
          const air = Math.max(0, player.y - ground);
          const { clip, at } = springPlayback(player, frame);
          rigMotion?.(clip, at);
          avatar.root.position.set(player.x, player.y, player.z);
          avatar.root.rotation.y = player.yaw;
          avatar.root.visible = Math.hypot(shot.position.x - player.x, shot.position.y - player.y - 1.15, shot.position.z - player.z) > 1.75;
          avatar.sync();
          const size = .68 + Math.min(.76, air * .038);
          shadow.position.set(player.x + .17, ground + .06, player.z - .14);
          shadow.scale.set(size, .012, size * .75);
          shadowMaterial.alpha = Math.max(.075, .30 - air * .007);
          const boxes: CubeArt[] = effects.flatMap(({ boxes }) => boxes);
          if (player.ride === 'flight') paintWindframe(boxes, player, frame.elapsed, frame.reducedMotion);
          moving.draw(boxes);
          for (const material of meshes.water) material.data.waterTime = frame.reducedMotion ? 0 : frame.elapsed;
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
