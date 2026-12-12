import { Container, FillGradient, Graphics } from 'pixi.js';
import type { MukaebAppearance } from '../../character/appearance';
import { overheadElevation } from '../../playground/renderers/actors';
import { depth, project } from '../../playground/renderers/projection';
import { createSurface } from '../../playground/renderers/surface';
import { classicAppearance, type EnvironmentAppearance } from '../environment';
import type { RoamRenderer, RoamRendererCallbacks, VisibleCounts } from '../sceneTypes';
import { supportBelow } from '../sim/spineSurfaces';
import type { Zone } from '../sim/types';
import { collectActors } from './actorsArt';
import { blendColor } from './artPalette';
import { makeAvatarSprite } from './avatarSprite';
import { paintSolid, paintSolids, shadeActor, shadeFootprint } from './overheadArt';
import { makeOverheadMaterials } from './overheadMaterials';
import { makeOverheadTerrain } from './overheadTerrain';
import { makeOverheadTraffic } from './overheadTraffic';
import { appearanceLightKey, collectWeather, lampSites, storybookAtmosphere } from './storybookAtmosphere';

export async function mount(host: HTMLElement, appearance: MukaebAppearance, callbacks: RoamRendererCallbacks): Promise<RoamRenderer> {
  const surface = await createSurface(host, callbacks, { background: 0xb18a68, world: '2d' });
  const avatar = makeAvatarSprite(appearance, callbacks.gear);
  const layer = new Container();
  const ground = new Container({ sortableChildren: true });
  const groundDetails = new Container();
  const pools = new Graphics({ blendMode: 'add' });
  const glow = surface.enhanced && new FillGradient({
    type: 'radial', center: { x: .5, y: .5 }, outerCenter: { x: .5, y: .5 }, outerRadius: .5,
    colorStops: [{ offset: 0, color: '#ff9d49b8' }, { offset: .5, color: '#ff8a373e' }, { offset: 1, color: '#ff752900' }],
    textureSpace: 'local', textureSize: 128,
  });
  const contact = new Graphics();
  const traffic = makeOverheadTraffic();
  const objects = new Container({ sortableChildren: true });
  const background = new Graphics();
  const hazeGradient = new FillGradient({
    start: { x: 0, y: 0 }, end: { x: 0, y: 1 },
    colorStops: [{ offset: 0, color: '#fff' }, { offset: .44, color: '#ffffff65' }, { offset: 1, color: '#ffffff00' }],
    textureSpace: 'local', textureSize: 64,
  });
  const haze = new Graphics().rect(0, 0, 1, 1).fill(hazeGradient);
  const materials = makeOverheadMaterials();
  const scenery = makeOverheadTerrain(ground, groundDetails, objects, materials,
    (context) => surface.app.renderer.graphicsContext.getGpuContext(context));
  const visibleActors = new Map<string, Graphics>();
  const movingWeather: Graphics[] = [];
  let destroyed = false;

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    scenery.destroy();
    avatar.destroy();
    traffic.destroy();
    surface.destroy();
    if (glow) glow.destroy();
    hazeGradient.destroy();
    materials.destroy();
  }

  try {
    surface.app.stage.addChild(background, layer, haze);
    surface.app.stage.eventMode = 'none';
    layer.addChild(ground, groundDetails, pools, contact, traffic.mesh, objects);
    objects.addChild(avatar.sprite);
    let x = 0, y = 0, z = 0, actualScale = 0;
    let zone: Zone | undefined;
    let recenter: number | undefined;
    let previous = 0;
    let backgroundKey = '';
    let lightBefore = '';
    let requestedLight = '';
    let requestedAtmosphere: ReturnType<typeof storybookAtmosphere> | undefined;
    const activeByZone: Partial<Record<Zone, EnvironmentAppearance>> = {};
    let sky = 0xc39873;
    return {
      draw(world, frame) {
        let counts: VisibleCounts = { cells: 0, actors: 0, carts: 0, blocks: 0 };
        surface.draw(() => {
          const { width, height } = surface.size;
          const { player } = world;
          const inside = world.zone === 'cistern';
          const light = appearanceLightKey(world, frame);
          if (!requestedAtmosphere || light !== requestedLight) {
            requestedLight = light;
            requestedAtmosphere = storybookAtmosphere(world, frame);
          }
          const nextEnvironment = frame.environment ?? classicAppearance;
          const groundY = supportBelow(world.zone, player.x, player.z, player.y + .06).y;
          const altitude = Math.max(0, player.y - groundY);
          const dt = Math.min(.10, Math.max(0, frame.elapsed - previous));
          const zoom = Math.min(31, Math.max(18, width / (inside ? 20 : 30)));
          const scale = Math.min(zoom, Math.max(8.5, height * .52 / (Math.cos(overheadElevation) * Math.max(5, altitude)))) / (frame.camera?.zoom ?? 1);
          const ease = frame.reducedMotion || zone !== world.zone || frame.elapsed < previous || recenter !== frame.camera?.recenter ? 1 : 1 - Math.exp(-7.4 * dt);
          x += (player.x - x) * ease;
          y += (groundY + altitude * .60 - y) * ease;
          z += (player.z - z) * ease;
          actualScale += (scale - actualScale) * ease;
          previous = frame.elapsed;
          zone = world.zone;
          recenter = frame.camera?.recenter;
          const center = project(x, y, z - (inside ? 1.2 : 2.8));
          const left = width * .5 - center.x * actualScale;
          const top = height * .54 - center.y * actualScale;
          layer.scale.set(actualScale);
          layer.position.set(left, top);
          const terrain = scenery.draw(world.zone, x, z, altitude, center, width * .5 / actualScale, height * .65 / actualScale,
            frame, requestedAtmosphere.overheadFace, player, world.district?.scenario.id);
          if (terrain.environmentReady) activeByZone[world.zone] = nextEnvironment;
          const activeEnvironment = activeByZone[world.zone] ?? nextEnvironment;
          materials.setStyle(activeEnvironment.textures);
          const visualFrame = frame.environment === activeEnvironment ? frame : { ...frame, environment: activeEnvironment };
          const displayLight = appearanceLightKey(world, visualFrame);
          if (lightBefore !== displayLight) {
            const atmosphere = displayLight === requestedLight ? requestedAtmosphere : storybookAtmosphere(world, visualFrame);
            if (!inside && surface.settings.shade2d) scenery.sunlight(atmosphere.sunDirection);
            pools.alpha = atmosphere.lanterns;
            pools.clear();
            if (glow && pools.alpha > .01) {
              for (const { x, base, z } of lampSites[world.zone]) {
                const p = project(x, base, z);
                pools.ellipse(p.x, p.y, 3.25, 2.1).fill(glow);
              }
            }
            layer.tint = atmosphere.tint;
            sky = inside ? atmosphere.sky : atmosphere.skyHorizon;
            haze.visible = !inside && activeEnvironment.sky !== 'classic';
            haze.tint = blendColor(atmosphere.fog, atmosphere.sky, .38);
            haze.alpha = Math.max(.09, Math.min(.32, .42 - (atmosphere.fogFar - atmosphere.fogNear) * .00095));
            lightBefore = displayLight;
          }
          const nextBackground = `${sky}:${width}:${height}`;
          if (backgroundKey !== nextBackground) {
            backgroundKey = nextBackground;
            background.clear().rect(0, 0, width, height).fill(sky);
            haze.scale.set(width, height * .84);
          }

          function within(px: number, pz: number, range = 0, py = 0) {
            const coordinates = project(px, py + 1, pz);
            const pixelX = coordinates.x * actualScale + left;
            const pixelY = coordinates.y * actualScale + top;
            const pad = (range + 1.25) * actualScale;
            return pixelX > -pad && pixelX < width + pad && pixelY > -pad && pixelY < height + pad;
          }
          const sampled = collectActors(world, frame, within);
          const live = new Set<string>();
          contact.clear();
          for (const group of sampled.groups) {
            shadeActor(contact, group);
            live.add(group.id);
            let art = visibleActors.get(group.id);
            if (!art) {
              art = new Graphics();
              visibleActors.set(group.id, art);
              objects.addChild(art);
            }
            art.zIndex = depth(group.x, group.z) + group.y * .49 - .015;
            paintSolids(art.clear(), group.boxes);
          }
          for (const [id, art] of visibleActors) {
            if (live.has(id)) continue;
            art.destroy();
            visibleActors.delete(id);
          }
          traffic.draw(sampled.traffic);
          const weather = collectWeather(world, visualFrame, within);
          for (const [index, piece] of weather.entries()) {
            let effect = movingWeather[index];
            if (!effect) {
              effect = new Graphics();
              movingWeather.push(effect);
              objects.addChild(effect);
            }
            effect.visible = true;
            effect.zIndex = depth(piece.x, piece.z) + piece.y * .49;
            paintSolid(effect.clear(), piece);
          }
          for (let index = weather.length; index < movingWeather.length; index++) movingWeather[index].visible = false;
          shadeFootprint(contact, { ...player, y: groundY }, .72 + Math.min(.71, altitude * .041), Math.max(.08, .29 - altitude * .0055));
          avatar.apply(world, frame);
          avatar.sprite.zIndex = depth(player.x, player.z) + player.y * .49 + .015;
          counts = { ...terrain, residentTextures: avatar.residentTextures + materials.residentTextures + 1,
            blocks: terrain.blocks + sampled.blocks + weather.length, actors: sampled.actors, carts: sampled.carts };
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
