import '@pixi/3d/webgl';
import { Camera3D, CubeGeometry, CylinderGeometry, DirectionalLight, FlatMaterial, Mesh3D, PointLight, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../../character/appearance';
import { attachTraveler } from './travelerGear';
import { createNativeRig } from '../../playground/renderers/pixiRig';
import { createSurface } from '../../playground/renderers/surface';
import { outdoorShadow, worldPasses } from '../../playground/renderers/worldLight';
import { classicAppearance } from '../environment';
import type { RoamRenderer, RoamRendererCallbacks, VisibleCounts } from '../sceneTypes';
import { supportBelow } from '../sim/spineSurfaces';
import type { RoamSnapshot } from '../sim/types';
import { collectActors } from './actorsArt';
import { avatarPlayback, avatarScale } from './avatarPose';
import { avatarFacing } from './conversation';
import { makeMeshBatches } from './meshBatches';
import { makeMeshTerrain } from './meshTerrain';
import { followOrbit, frameShot } from './orbitCamera';
import { appearanceLightKey, collectWeather, lampSites, storybookAtmosphere } from './storybookAtmosphere';

const sky = 0x8eb3c3;
const below = 0x31332f;
const origin = { x: 0, y: 0, z: 0 };
const sunDistance = 236;

export async function mount(host: HTMLElement, appearance: MukaebAppearance, callbacks: RoamRendererCallbacks): Promise<RoamRenderer> {
  const surface = await createSurface(host, callbacks, { background: sky, world: '3d' });
  const release: (() => void)[] = [];
  let releaseMaterials: (() => void) | undefined;
  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (let index = release.length - 1; index >= 0; index--) release[index]();
    surface.destroy();
    releaseMaterials?.();
  }

  try {
    const camera = new Camera3D({ fov: 55, near: .10, far: 340 });
    const twilight = { skyColor: sky, groundColor: 0xc5c3b5 };
    const ambient = { skyColor: 0xedf2e8, groundColor: 0xb58770, intensity: .72 };
    const fog = { type: 'linear' as const, color: sky, near: 72, far: 295 };
    const view = new View3D({
      camera, autoResize: true, cull: 'cpu', background: twilight, passes: worldPasses(surface.enhanced, true, surface.settings), shadowQuality: surface.shadowQuality, shadowFilter: surface.shadowFilter,
      environment: ambient, fog,
    });
    surface.app.stage.addChild(view);
    surface.app.stage.eventMode = 'none';
    const sun = new DirectionalLight({ castShadow: surface.castShadow, shadow: outdoorShadow(surface.shadowQuality, surface.shadowFilter) });
    sun.position.set(-50, 85, 35);
    sun.lookAt(origin);
    view.root.addChild(sun);
    const lampCount = surface.enhanced ? Math.max(lampSites.basin.length, lampSites.cistern.length) : 0;
    const lamps = Array.from({ length: lampCount }, () => {
      const lamp = new PointLight({ color: 0xffad54, range: 6.8, radius: .72 });
      view.root.addChild(lamp);
      return lamp;
    });
    const resources = makeMeshBatches({ enhanced: surface.settings.materials, shadows: surface.castShadow ? 'all' : undefined });
    releaseMaterials = resources.destroy;
    const scenery = makeMeshTerrain(view.root, resources);
    release.push(scenery.destroy);
    const dynamic = resources.dynamicCubes(view.root);
    release.push(dynamic.destroy);

    let apply: ReturnType<typeof attachTraveler> | undefined;
    const avatar = createNativeRig(appearance, (rig) => { apply = attachTraveler(rig, callbacks.gear); });
    avatar.root.scale.set(avatarScale);
    view.root.addChild(avatar.root);
    release.push(avatar.destroy);
    const disk = new CylinderGeometry({ radiusTop: 1, radiusBottom: 1, height: 1, radialSegments: 14 });
    const shade = new FlatMaterial({ baseColor: 0x4a3e35, alpha: .29, alphaMode: 'blend' });
    const shadow = new Mesh3D({ geometry: disk, material: shade, castShadow: false, receiveShadow: false });
    view.root.addChild(shadow);
    const sunGeometry = new CubeGeometry();
    const sunMaterial = new FlatMaterial({ baseColor: 0xffdd9d, fog: false });
    const sunShape = new Mesh3D({ geometry: sunGeometry, material: sunMaterial, castShadow: false, receiveShadow: false });
    sunShape.rotation.set(.15, .72, -.19);
    sunShape.scale.set(7);
    sunShape.position.set(-112, 68, -246);
    view.root.addChild(sunShape);
    release.push(() => { shadow.destroy(); disk.destroy(); shade.destroy(); sunShape.destroy(); sunGeometry.destroy(); sunMaterial.destroy(); });
    const trackCamera = followOrbit(camera);
    let zone: RoamSnapshot['zone'] | undefined;
    let lastLightKey: ReturnType<typeof appearanceLightKey> | undefined;
    let skySun: readonly [number, number, number] | undefined;
    let presented = classicAppearance;

    return {
      draw(world, frame) {
        let counts: VisibleCounts = { cells: 0, actors: 0, carts: 0, blocks: 0 };
        surface.draw(() => {
          const { player } = world;
          const requested = frame.environment ?? classicAppearance;
          const environmentReady = resources.applyFinish(requested.textures);
          if (environmentReady) presented = requested;
          const appearanceFrame = environmentReady ? frame : { ...frame, environment: presented };
          const lightKey = appearanceLightKey(world, appearanceFrame);
          if (zone !== world.zone || lightKey !== lastLightKey) {
            const indoor = world.zone === 'cistern';
            const light = storybookAtmosphere(world, appearanceFrame);
            twilight.skyColor = light.sky;
            twilight.groundColor = light.skyHorizon;
            ambient.skyColor = light.ambientSky;
            ambient.groundColor = light.ambientGround;
            ambient.intensity = light.ambientIntensity * (indoor ? 1 : .83);
            fog.color = light.fog;
            fog.near = light.fogNear;
            fog.far = light.fogFar;
            sun.color = light.sun;
            sun.intensity = light.sunIntensity * (indoor ? 1.3 : 2.32);
            lamps.forEach((lamp, i) => {
              const site = lampSites[world.zone][i];
              lamp.visible = !!site && light.lanterns > .01;
              if (!lamp.visible) return;
              lamp.position.set(site.x, site.y + .1, site.z);
              lamp.intensity = light.lanterns * (indoor ? 6 : 14);
            });
            sunShape.visible = !indoor && light.sunIntensity > .58;
            sunMaterial.baseColor = light.sun;
            const [sunX, sunY, sunZ] = light.sunDirection;
            if (sun.position.x !== sunX || sun.position.y !== sunY || sun.position.z !== sunZ) {
              sun.position.set(sunX, sunY, sunZ);
              sun.lookAt(origin);
            }
            if (!indoor && presented.lighting !== 'classic') {
              const scale = sunDistance / Math.hypot(sunX, sunY, sunZ);
              skySun = [sunX * scale, sunY * scale, sunZ * scale];
            } else if (skySun) {
              skySun = undefined;
              sunShape.position.set(-112, 68, -246);
            }
            if (zone !== world.zone) view.background = indoor ? below : twilight;
            lastLightKey = lightKey;
            zone = world.zone;
          }
          const aspect = surface.size.width / surface.size.height;
          const coverage = frame.shotCamera ? frameShot(camera, frame.shotCamera, aspect) : trackCamera(world, frame, aspect);
          if (skySun && sunShape.visible) {
            const { x, y, z } = coverage.position;
            sunShape.position.set(x + skySun[0], y + skySun[1], z + skySun[2]);
          }
          const terrain = scenery.draw(world.zone, player, frame, coverage, world.district?.scenario.id);
          view.worldToScreen(player);
          const onScreen = (x: number, z: number, radius = 0, y = 0) => {
            const screen = view.worldToScreen({ x, y: y + 1, z }, undefined, true);
            if (!screen) return false;
            const margin = radius * 31 + 17;
            return screen.x >= -margin && screen.x <= surface.size.width + margin && screen.y >= -margin && screen.y <= surface.size.height + margin;
          };
          const visible = collectActors(world, frame, onScreen);
          const weather = collectWeather(world, appearanceFrame, onScreen);
          const boxes = [...visible.traffic, ...visible.groups.flatMap(({ boxes }) => boxes), ...weather];
          dynamic.draw(boxes);
          for (const material of resources.water) material.data.waterTime = frame.reducedMotion ? 0 : frame.elapsed;
          const playback = avatarPlayback(world, frame);
          apply?.(playback.clip, playback.at);
          avatar.root.position.set(player.x, player.y, player.z);
          avatar.root.rotation.y = avatarFacing(world);
          const eye = coverage.position;
          avatar.root.visible = Math.hypot(eye.x - player.x, eye.y - player.y - 1.15, eye.z - player.z) > .71;
          avatar.sync();
          const ground = supportBelow(world.zone, player.x, player.z, player.y + .06).y;
          const flight = Math.max(0, player.y - ground);
          const size = .72 + Math.min(.79, flight * .050);
          shadow.position.set(player.x + .10, ground + .08, player.z + .16);
          shadow.scale.set(size, .012, size * .77);
          shade.alpha = Math.max(.075, .30 - flight * .0064);
          counts = { ...terrain, residentTextures: resources.residentTextures, environmentReady,
            blocks: terrain.blocks + visible.blocks + weather.length, actors: visible.actors, carts: visible.carts };
        });
        return counts;
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
