import '@pixi/3d/webgl';
import { Camera3D, Container3D, CubeGeometry, DirectionalLight, FlatMaterial, Mesh3D, PhongMaterial, View3D } from '@pixi/3d';
import type { MukaebAppearance } from '../character/appearance';
import { guideAppearance, guideScale, playerScale, positionConversationRig, positionRig, prepareConversationRig } from '../playground/renderers/actors';
import type { Stone } from '../playground/renderers/landscape';
import { createNativeRig } from '../playground/renderers/pixiRig';
import { createSurface } from '../playground/renderers/surface';
import { traceTiles } from './labScenery';
import { createStationLabels, labArt, stationFocused, type MountLabView } from './labRender';
import { waymarks, type CourierRoute } from './labWorld';

const palettes: MukaebAppearance['paletteId'][] = ['indigo', 'original', 'original', 'ochre', 'sage'];

export const mount: MountLabView = async (host, appearance, callbacks, art = labArt) => {
  const { stations, backdrop: sky } = art;
  const surface = await createSurface(host, callbacks, { background: sky });
  const rigs: ReturnType<typeof createNativeRig>[] = [];
  const cube = new CubeGeometry();
  const matte = new Map<number, PhongMaterial>();
  const glow = new Map<number, FlatMaterial>();
  const destroy = () => {
    for (const rig of rigs.splice(0)) rig.destroy();
    surface.destroy();
    cube.destroy();
    for (const material of [...matte.values(), ...glow.values()]) material.destroy();
  };

  try {
    const camera = new Camera3D({ fov: 52, near: .12, far: 72 });
    const view = new View3D({ camera, background: sky, autoResize: true, toneMapping: 'none', cull: 'cpu',
      environment: { skyColor: 0xfff2e2, groundColor: 0xc39978, intensity: .92 },
      fog: { type: 'linear', color: sky, near: 24, far: 52 },
    });
    const labels = createStationLabels(stations);
    surface.app.stage.addChild(view, labels.root);
    surface.app.stage.eventMode = 'none';
    const sun = new DirectionalLight({ color: 0xffe6c1, intensity: 1.7 });
    sun.position.set(-8, 16, 9);
    sun.lookAt({ x: 0, y: 0, z: -2 });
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

    addBox({ x: 0, y: -.81, z: -7, w: 85, h: .4, d: 67, color: 0xd6ac82 });
    for (const piece of [art.floor, ...art.scenery]) addBox(piece);
    const cargo = art.cargo?.map((piece) => addBox(piece)) ?? [];
    const sealGems = art.courier ? waymarks.map(({ x, z }) => addBox({ x, y: .62, z, w: .25, h: .25, d: .25, color: 0xffe29f, glow: true })) : [];
    const paths = new Map<Exclude<CourierRoute, null>, Container3D>();
    for (const route of art.courier ? ['sheltered', 'shortcut'] as const : []) {
      const path = new Container3D();
      paths.set(route, path);
      view.root.addChild(path);
      for (const tile of traceTiles(route)) addBox(tile, path);
    }
    const avatar = createNativeRig(appearance, prepareConversationRig);
    rigs.push(avatar);
    avatar.root.scale.set(playerScale);
    view.root.addChild(avatar.root);
    const npcs = stations.map((station, index) => {
      const npc = createNativeRig({ ...guideAppearance, paletteId: station.palette ?? palettes[index % palettes.length],
        outfitId: index === 2 ? 'original' : 'traveler' }, prepareConversationRig);
      rigs.push(npc);
      npc.root.scale.set(guideScale);
      npc.root.position.set(station.x, .22, station.z);
      view.root.addChild(npc.root);
      return npc;
    });

    let last: number | undefined;
    let followX = 0;
    let followZ = 0;
    let dialoguePan = 0;
    return {
      draw(state, frame) {
        surface.draw(() => {
          const { player, route, seals } = state;
          const narrow = surface.size.width / surface.size.height < 1;
          const ease = frame.reducedMotion || last === undefined ? 1 : 1 - Math.exp(-6.2 * Math.min(.08, frame.elapsed - last));
          last = frame.elapsed;
          followX += (player.x - followX) * ease;
          followZ += (player.z - followZ) * ease;
          const pan = art.dialogueSpace && state.open && surface.size.width >= 700 ? 1.8 : 0;
          dialoguePan += (pan - dialoguePan) * ease;
          camera.fov = narrow ? 61 : 54;
          camera.position.set(followX + dialoguePan + (narrow ? .65 : 1.85), narrow ? 8.7 : 9.6, followZ + (narrow ? 9.6 : 11));
          camera.lookAt({ x: followX + dialoguePan - .1, y: 1.12, z: followZ - 3.65 });
          avatar.root.position.set(player.x, 0, player.z);
          avatar.root.rotation.y = player.yaw;
          if (state.open) positionConversationRig(avatar.rig, { seconds: frame.elapsed, lineSeconds: frame.speech?.seconds,
            text: frame.speech?.text, role: 'listen', seed: 2, reducedMotion: frame.reducedMotion });
          else positionRig(avatar.rig, player.walking ? 'walk' : 'idle', frame.elapsed, frame.reducedMotion);
          avatar.sync();
          npcs.forEach((npc, i) => {
            const station = stations[i];
            const focused = stationFocused(state, station.id);
            npc.root.rotation.y = focused ? Math.atan2(player.x - station.x, player.z - station.z) : .18;
            if (state.open === station.id) {
              positionConversationRig(npc.rig, { seconds: frame.elapsed, lineSeconds: frame.speech?.seconds,
                text: frame.speech?.text, role: frame.speech ? 'speak' : 'idle', style: 'warm', seed: i + .75,
                reducedMotion: frame.reducedMotion });
            } else positionRig(npc.rig, focused ? 'wave' : 'idle', frame.elapsed + i * .3, frame.reducedMotion);
            npc.sync();
            labels.place(i, view.worldToScreen({ x: station.x, y: 3.38, z: station.z - .4 }));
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
