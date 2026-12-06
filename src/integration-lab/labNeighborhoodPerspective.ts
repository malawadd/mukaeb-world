import { Container3D } from '@pixi/3d';
import { box, placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import type { Tile } from '../free-roam/renderers/groundArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import { makeMeshBatches } from '../free-roam/renderers/meshBatches';
import { craft } from '../free-roam/renderers/storybookKit';
import type { GroundPoint } from '../playground/world';
import { blocksPortrait } from './labConversationCamera';
import { citizenPatrol, type LabFrame, type PlazaArt, type PlazaWorld } from './labRender';
import { plazaSceneryVisible } from './labRoamCamera';

function flatSurface(piece: CubeArt): Tile {
  const { x, y, z, w, h, d, color, yaw = 0 } = piece;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const at = (u: number, v: number) => ({ x: x + u * cos + v * sin, y: y + h, z: z + v * cos - u * sin });
  return { color, corners: [at(-w / 2, -d / 2), at(-w / 2, d / 2), at(w / 2, d / 2), at(w / 2, -d / 2)] };
}

function actorShadow(x: number, z: number, size: number) {
  return { ...craft(x + .07, .042, z - .04, size, .012, size * .64, 0x64495a, 'stone', 'dressed'), alpha: .22 };
}

export function buildNeighborhoodPerspective(parent: Container3D, art: PlazaArt & { neighborhood: NonNullable<PlazaArt['neighborhood']> }) {
  const { neighborhood } = art;
  const mesh = makeMeshBatches();
  const freight = new Container3D();
  const world = new Container3D();
  parent.addChild(world, freight);
  const tiles = mesh.tileMesh(world, neighborhood.land.filter((piece) => !piece.alpha).map(flatSurface));
  const removeStatic = mesh.staticCubes(world, [art.floor, ...neighborhood.land.filter((piece) => piece.alpha),
    ...neighborhood.structures.flatMap((group) => group.cameraCutout || group.cutaway ? [] : group.boxes)]);
  const cutouts = neighborhood.structures.filter((group) => group.cameraCutout || group.cutaway).map((group) => {
    const root = new Container3D();
    world.addChild(root);
    return { ...group, root, remove: mesh.staticCubes(root, group.boxes) };
  });
  const removeFreight = mesh.staticCubes(freight, art.cargo ?? []);
  const moving = mesh.dynamicCubes(world);
  const citizens = neighborhood.citizens.map((entry) => ({ entry, patrol: citizenPatrol(entry) }));
  const faces = [0xbc8463, 0xaa7457, 0xbfa183, 0x9b6657];
  const coats = [0x788353, 0xa87058, 0x5b6481, 0x936887];
  const crate = [box(0, .54, .72, .62, .56, .48, 0x9f754f), box(0, 1.08, .72, .66, .07, .51, 0xc59360),
    box(0, .78, .964, .63, .065, .02, 0x74a492)];
  let lastBeat = -1, lastX = 0, lastZ = 0;
  let lastFramedStation: GroundPoint | undefined;
  let lastOpen: PlazaWorld['open'];

  return {
    draw(state: PlazaWorld, frame: LabFrame, camera: GroundPoint, framedStation?: GroundPoint) {
      freight.visible = Boolean(frame.cargo);
      for (const cutout of cutouts) {
        cutout.root.visible = plazaSceneryVisible(cutout, state.player, camera);
      }
      const seconds = frame.reducedMotion ? 0 : Math.floor(frame.elapsed * 18) / 18;
      const { x: playerX, z: playerZ } = state.player;
      if (seconds === lastBeat && playerX === lastX && playerZ === lastZ && framedStation === lastFramedStation && state.open === lastOpen) return;
      lastBeat = seconds;
      lastX = playerX;
      lastZ = playerZ;
      lastFramedStation = framedStation;
      lastOpen = state.open;
      const parts = [...neighborhood.motion(seconds), ...neighborhood.work?.(state, frame) ?? [],
        ...art.stations.map(({ x, z }) => actorShadow(x, z, 1.04))];
      if (!framedStation) parts.push(actorShadow(playerX, playerZ, 1.14));
      for (const [index, { entry, patrol }] of citizens.entries()) {
        const { x, z, yaw, walking } = patrol(seconds);
        if (framedStation && blocksPortrait({ x, z }, camera, framedStation)) continue;
        const pose = { x, y: 0, z, yaw };
        const stride = walking && !frame.reducedMotion ? Math.sin(seconds * 8.4 + entry.start) * .75 : 0;
        paintCitizen(parts, pose, coats[index % coats.length], faces[index % faces.length], { stride, wave: 0, carrying: entry.carry });
        if (entry.carry) placeBoxes(parts, pose, crate);
        parts.push(actorShadow(x, z, .91));
      }
      moving.draw(parts);
    },
    destroy() {
      moving.destroy();
      tiles();
      removeStatic();
      for (const cutout of cutouts) {
        cutout.remove();
        cutout.root.destroy();
      }
      removeFreight();
      world.destroy();
      freight.destroy();
      mesh.destroy();
    },
  };
}
