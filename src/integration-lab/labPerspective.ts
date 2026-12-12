import '@pixi/3d/webgl';
import { Camera3D, Container3D, CubeGeometry, DirectionalLight, FlatMaterial, Mesh3D, PhongMaterial, PlaneGeometry, View3D } from '@pixi/3d';
import { Assets, type Texture } from 'pixi.js';
import type { MukaebAppearance } from '../character/appearance';
import { dressTradeCharacter, tradeAppearance } from '../character/rig/tradeCostume';
import { dressGuildCharacter } from '../character/rig/guildCostume';
import { guideAppearance, guideScale, playerScale, positionConversationRig, positionGuildWorkRig, positionRig, prepareConversationRig } from '../playground/renderers/actors';
import type { Stone } from '../playground/renderers/landscape';
import { createNativeRig } from '../playground/renderers/pixiRig';
import { createSurface } from '../playground/renderers/surface';
import { marketShadow, worldPasses } from '../playground/renderers/worldLight';
import { plazaHorizon } from './plazaHorizon';
import { warmPlazaShaders } from './plazaShaderWarmup';
import { conversationCamera, shopPanelStacks } from './labConversationCamera';
import { buildNeighborhoodPerspective } from './labNeighborhoodPerspective';
import { workingClerk } from './labGuildWork';
import { traceTiles } from './labScenery';
import { createStationLabels, labArt, showDeskSign, showLandmark, stationFocused, type MountLabView } from './labRender';
import { clearRoamPosition, prepareRoamCamera } from './labRoamCamera';
import { waymarks, type CourierRoute } from './labWorld';

import { streetSpeech } from './streetSpeech';

const palettes: MukaebAppearance['paletteId'][] = ['indigo', 'original', 'original', 'ochre', 'sage'];

export const mount: MountLabView = async (host, appearance, callbacks, art = labArt) => {
  const { stations, backdrop: sky, neighborhood, landmarks = [] } = art;
  const surface = await createSurface(host, callbacks, { background: sky, world: neighborhood ? '3d' : undefined, market: true });
  const { shadowQuality, shadowFilter, settings } = surface;
  let horizon: Awaited<ReturnType<typeof plazaHorizon>>;
  const rigs = new Set<ReturnType<typeof createNativeRig>>();
  const cube = new CubeGeometry();
  const matte = new Map<number, PhongMaterial>();
  const glow = new Map<number, FlatMaterial>();
  let activeNeighborhood: ReturnType<typeof buildNeighborhoodPerspective> | undefined;
  let textile: { geometry: PlaneGeometry; material: PhongMaterial } | undefined;
  const destroy = () => {
    horizon?.destroy();
    activeNeighborhood?.destroy();
    for (const rig of rigs) rig.destroy();
    rigs.clear();
    surface.destroy();
    cube.destroy();
    textile?.geometry.destroy();
    textile?.material.destroy();
    for (const material of [...matte.values(), ...glow.values()]) material.destroy();
  };

  try {
    const camera = new Camera3D({ fov: 52, near: neighborhood ? .36 : .12, far: neighborhood ? 96 : 72 });
    const view = new View3D({ camera, background: sky, autoResize: true, toneMapping: 'none', cull: 'cpu',
      passes: neighborhood ? worldPasses(surface.enhanced, true, settings) : [], shadowQuality, shadowFilter,
      environment: neighborhood
        ? { skyColor: 0xc7e2ff, groundColor: 0xe2adae, intensity: .71 }
        : { skyColor: 0xfff2e2, groundColor: 0xc39978, intensity: .92 },
      fog: { type: 'linear', color: neighborhood ? 0xd0a0ac : sky, near: neighborhood ? 19 : 24, far: neighborhood ? 59 : 52 },
    });
    const labels = createStationLabels(stations);
    const signs = createStationLabels(landmarks);
    surface.app.stage.addChild(view, labels.root, signs.root);
    const chatter = streetSpeech(surface.app.stage, neighborhood);
    surface.app.stage.eventMode = 'none';
    const sun = new DirectionalLight({ color: 0xffe6c1, intensity: neighborhood ? 2.49 : 1.7,
      castShadow: Boolean(neighborhood && surface.castShadow), shadow: marketShadow(shadowQuality, shadowFilter) });
    sun.position.set(-12, 16, neighborhood ? -10 : 9);
    sun.lookAt({ x: 0, y: 0, z: -2 });
    const streetSplit = sun.shadow.lambda;
    view.root.addChild(sun);

    function addBox(piece: Stone, parent = view.root) {
      const { color, glow: lit, x, y, z, w, h, d } = piece;
      const materials = lit ? glow : matte;
      let material = materials.get(color);
      if (!material) {
        if (lit) {
          const created = new FlatMaterial({ baseColor: color });
          glow.set(color, created);
          material = created;
        } else {
          const created = new PhongMaterial({ baseColor: color, specularStrength: .025 });
          matte.set(color, created);
          material = created;
        }
      }
      const mesh = new Mesh3D({ geometry: cube, material });
      mesh.position.set(x, y + h * .5, z);
      mesh.scale.set(w, h, d);
      parent.addChild(mesh);
      return mesh;
    }

    if (neighborhood) {
      if (art.horizon) horizon = await plazaHorizon(view, art.horizon);
      const rim = new DirectionalLight({ color: 0xffdef2, intensity: .83 });
      rim.position.set(8, 5, 14);
      rim.lookAt({ x: 0, y: 1, z: 0 });
      view.root.addChild(rim);
      activeNeighborhood = buildNeighborhoodPerspective(view.root, { ...art, neighborhood }, settings.materials, surface.castShadow);
    } else {
      addBox({ x: 0, y: -.81, z: -7, w: 85, h: .4, d: 67, color: 0xd6ac82 });
      for (const piece of [art.floor, ...art.scenery]) addBox(piece);
    }
    if (art.wallArt) {
      const { x, y, z, width, height, image } = art.wallArt;
      const texture = await Assets.load<Texture>(image).catch(() => undefined);
      if (texture) {
        textile = {
          geometry: new PlaneGeometry({ flipV: true }),
          material: new PhongMaterial({ baseColorTexture: texture, specularStrength: 0 }),
        };
        const banner = new Mesh3D({ ...textile, label: 'Guild crest textile' });
        banner.position.set(x, y, z);
        banner.scale.set(width, height, 1);
        view.root.addChild(banner);
      }
    }
    const roamingCamera = neighborhood && prepareRoamCamera(neighborhood.structures);
    const cargo = neighborhood ? [] : art.cargo?.map((piece) => addBox(piece)) ?? [];
    const marker = neighborhood ? stations.map((station) => addBox({
      x: station.x, y: 2.75, z: station.z, w: .155, h: .155, d: .14, color: station.color, glow: true,
    })) : [];
    const waypointMarker = neighborhood ? addBox({
      x: 0, y: 0, z: 0, w: .245, h: .245, d: .245, color: 0xffdf90, glow: true,
    }) : undefined;
    const sealGems = art.courier ? waymarks.map(({ x, z }) => addBox({ x, y: .62, z, w: .25, h: .25, d: .25, color: 0xffe29f, glow: true })) : [];
    const paths = new Map<Exclude<CourierRoute, null>, Container3D>();
    for (const route of art.courier ? ['sheltered', 'shortcut'] as const : []) {
      const path = new Container3D();
      paths.set(route, path);
      view.root.addChild(path);
      for (const tile of traceTiles(route)) addBox(tile, path);
    }
    const avatar = createNativeRig(appearance, prepareConversationRig);
    rigs.add(avatar);
    avatar.root.scale.set(playerScale);
    view.root.addChild(avatar.root);
    const npcs = new Map<number, ReturnType<typeof createNativeRig>>();
    function hire(index: number) {
      const station = stations[index];
      const npc = createNativeRig(station.tradeCostume ? tradeAppearance(station.tradeCostume, station.tradeVariant) : { ...guideAppearance, paletteId: station.palette ?? palettes[index % palettes.length],
        outfitId: station.guildCostume || index !== 2 ? 'traveler' : 'original' }, (rig) => {
        prepareConversationRig(rig);
        if (station.tradeCostume) dressTradeCharacter(rig, station.tradeCostume, station.tradeVariant);
        if (station.guildCostume) dressGuildCharacter(rig, station.guildCostume);
      });
      rigs.add(npc);
      npcs.set(index, npc);
      npc.root.scale.set(guideScale);
      npc.root.position.set(station.x, neighborhood ? 0 : .22, station.z);
      view.root.addChild(npc.root);
      return npc;
    }

    let last: number | undefined;
    let followX = 0;
    let followZ = 0;
    let dialoguePan = 0;
    let dialogueLift = 0;
    let cameraElevation = 0;
    let cameraReach = 1;
    return {
      prepare: neighborhood ? (signal, state, frame) => {
        // Include the moving crowd's translucent shadows in the material set.
        activeNeighborhood?.draw(state, frame, camera.position);
        return warmPlazaShaders(surface.app.renderer, view, signal);
      } : undefined,
      draw(state, frame) {
        surface.draw(() => {
          const { player, route, seals, waypoint } = state;
          const narrow = surface.size.width / surface.size.height < 1;
          const speakingTo = frame.firstPersonConversation ? stations.find(({ id }) => id === state.open) : undefined;
          const shot = speakingTo && conversationCamera(player, speakingTo, surface.size, frame.shopWorkspace);
          // Close conversations can devote more of the near shadow map to the face and hat.
          sun.shadow.lambda = shot && !narrow ? .88 : streetSplit;
          const ease = frame.cameraCut || frame.reducedMotion || last === undefined ? 1 : 1 - Math.exp(-6.2 * Math.min(.08, frame.elapsed - last));
          last = frame.elapsed;
          followX += (player.x - followX) * ease;
          followZ += (player.z - followZ) * ease;
          const stacked = frame.shopWorkspace ? shopPanelStacks(surface.size.width) : surface.size.width < 700;
          const pan = art.dialogueSpace && state.open && !stacked ? (frame.shopWorkspace ? 5.25 : neighborhood ? 3.25 : 1.8) : 0;
          const lift = neighborhood && state.open && stacked ? (frame.shopWorkspace ? 4.2 : 3.1) : 0;
          dialoguePan += (pan - dialoguePan) * ease;
          dialogueLift += (lift - dialogueLift) * ease;
          if (shot) {
            camera.fov = shot.fov;
            camera.position.set(shot.eye.x, shot.eye.y, shot.eye.z);
            camera.lookAt(shot.aim);
          } else if (roamingCamera) {
            const desired = { x: followX + dialoguePan + (narrow ? .65 : 1.26), y: narrow ? 6.25 : 6.15,
              z: followZ + (narrow ? 7.3 : 8.8) };
            const clear = roamingCamera(player, desired, cameraElevation + (desired.y - cameraElevation) * ease);
            cameraElevation = clear.y;
            cameraReach = Math.min(clear.reach, cameraReach + (1 - cameraReach) * ease);
            const eye = clearRoamPosition(player, desired, cameraElevation, cameraReach);
            camera.position.set(eye.x, eye.y, eye.z);
            camera.fov = (narrow ? 66 : 62) + (1 - cameraReach) * 13;
            camera.lookAt({ x: player.x + (followX + dialoguePan - .17 - player.x) * cameraReach,
              y: (narrow ? 1.73 : 2.15) - dialogueLift * cameraReach, z: player.z + (followZ - (narrow ? 2.95 : 4.35) - player.z) * cameraReach });
          } else {
            camera.fov = narrow ? 61 : 54;
            camera.position.set(followX + dialoguePan + (narrow ? .65 : 1.85), narrow ? 8.7 : 9.6, followZ + (narrow ? 9.6 : 11));
            camera.lookAt({ x: followX + dialoguePan - .1, y: 1.12, z: followZ - 3.65 });
          }
          horizon?.follow();
          activeNeighborhood?.draw(state, frame, camera.position, speakingTo);
          chatter?.(state, surface.size, (x, y, z) => view.worldToScreen({ x, y, z }), frame.reducedMotion);
          landmarks.forEach((site, index) => {
            const visible = showLandmark(site, state);
            signs.place(index, visible ? view.worldToScreen({ x: site.x, y: site.height, z: site.z }) : null);
          });
          if (waypointMarker) {
            waypointMarker.visible = Boolean(waypoint && !state.open);
            if (waypoint) {
              const lift = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 3) * .12;
              waypointMarker.position.set(waypoint.x, 3.67 + lift, waypoint.z);
              waypointMarker.rotation.set(0, .4, Math.PI / 4);
            }
          }
          avatar.root.visible = !shot;
          if (!shot) {
            avatar.root.position.set(player.x, 0, player.z);
            avatar.root.rotation.y = player.yaw;
            if (state.open) positionConversationRig(avatar.rig, { seconds: frame.elapsed, lineSeconds: frame.speech?.seconds,
              text: frame.speech?.text, role: 'listen', seed: 2, reducedMotion: frame.reducedMotion });
            else positionRig(avatar.rig, player.walking ? 'walk' : 'idle', frame.elapsed, frame.reducedMotion);
            avatar.sync();
          }
          stations.forEach((station, i) => {
            const focused = stationFocused(state, station.id);
            const working = workingClerk(station, state);
            const dx = Math.abs(station.x - followX), dz = station.z - followZ;
            const visible = !neighborhood || focused || dx < 17 && dz < 7.8 && dz > -22;
            let npc = npcs.get(i);
            if (!visible || station.vacant) {
              if (npc) {
                npc.root.visible = false;
                if (dx > 26 || Math.abs(dz) > 31) {
                  rigs.delete(npc);
                  npcs.delete(i);
                  npc.destroy();
                }
              }
              labels.place(i, focused && !state.open ? view.worldToScreen({ x: station.x, y: 3.25, z: station.z }) : null);
              if (neighborhood) marker[i].visible = focused && !state.open;
              return;
            }
            npc ??= hire(i);
            npc.root.visible = true;
            npc.root.rotation.y = shot && speakingTo === station ? shot.yaw
              : focused && !working ? Math.atan2(player.x - station.x, player.z - station.z) : station.yaw ?? .18;
            if (state.open === station.id) {
              positionConversationRig(npc.rig, { seconds: frame.elapsed, lineSeconds: frame.speech?.seconds,
                text: frame.speech?.text, role: frame.speech ? 'speak' : 'idle', style: station.conversationStyle ?? 'warm', seed: i + .75,
                reducedMotion: frame.reducedMotion });
            } else if (working) positionGuildWorkRig(npc.rig, working, frame.elapsed, frame.reducedMotion);
            else positionRig(npc.rig, focused ? 'wave' : 'idle', frame.elapsed + i * .3, frame.reducedMotion);
            npc.sync();
            if (neighborhood) {
              labels.place(i, showDeskSign(station, state) ? view.worldToScreen({ x: station.x, y: 3.45, z: station.z }) : null);
              marker[i].visible = focused && !state.open;
              marker[i].rotation.set(0, .4, Math.PI / 4);
            } else {
              labels.place(i, view.worldToScreen({ x: station.x, y: 3.38, z: station.z - .4 }));
            }
          });
          for (const [id, trail] of paths) trail.visible = id === route;
          for (const mesh of cargo) mesh.visible = Boolean(frame.cargo);
          sealGems.forEach((mesh, i) => {
            mesh.visible = Boolean(route && !seals?.includes(waymarks[i].id));
            mesh.rotation.y = frame.reducedMotion ? .5 : frame.elapsed * .62;
          });
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
