import { Container3D } from '@pixi/3d';
import { plazaPaving } from './plazaPaving';
import { makeArtTexture } from '../free-roam/renderers/artTextures';
import { makeStreetCitizen } from './labStreetCitizen';
import { makeMeshBatches } from '../free-roam/renderers/meshBatches';
import { craft } from '../free-roam/renderers/storybookKit';
import type { GroundPoint } from '../playground/world';
import { blocksPortrait } from './labConversationCamera';
import { type LabFrame, type PlazaArt, type PlazaWorld } from './labRender';
import { plazaSceneryVisible } from './labRoamCamera';

function actorShadow(x: number, z: number, size: number) {
  return { ...craft(x + .07, .042, z - .04, size, .012, size * .64, 0x64495a, 'stone', 'dressed'), alpha: .22 };
}

export function buildNeighborhoodPerspective(parent: Container3D, art: PlazaArt & { neighborhood: NonNullable<PlazaArt['neighborhood']> },
  detailed: boolean, castShadow: boolean) {
  const { neighborhood } = art;
  const mesh = makeMeshBatches({ enhanced: detailed, shadows: castShadow ? 'all' : undefined,
    createTexture: (finish) => makeArtTexture(finish, 'sunlit') });
  const freight = new Container3D();
  const world = new Container3D();
  parent.addChild(world, freight);
  const tiles = plazaPaving(world, art.floor, neighborhood.land, detailed);
  const removeStatic = mesh.staticCubes(world, [
    ...neighborhood.structures.flatMap((group) => group.cameraCutout || group.cutaway ? [] : group.boxes)]);
  const cutouts = neighborhood.structures.filter((group) => group.cameraCutout || group.cutaway).map((group) => {
    const root = new Container3D();
    world.addChild(root);
    return { ...group, root, remove: mesh.staticCubes(root, group.boxes) };
  });
  const removeFreight = mesh.staticCubes(freight, art.cargo ?? []);
  const moving = mesh.dynamicCubes(world);
  const citizens = neighborhood.citizens.map(makeStreetCitizen);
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
      for (const material of mesh.water) material.data.waterTime = seconds;
      const { x: playerX, z: playerZ } = state.player;
      if (seconds === lastBeat && playerX === lastX && playerZ === lastZ && framedStation === lastFramedStation && state.open === lastOpen) return;
      lastBeat = seconds;
      lastX = playerX;
      lastZ = playerZ;
      lastFramedStation = framedStation;
      lastOpen = state.open;
      const parts = [...neighborhood.motion(seconds), ...neighborhood.work?.(state, frame) ?? [],
        ...art.stations.filter((s) => !s.vacant).map(({ x, z }) => actorShadow(x, z, 1.04))];
      if (!framedStation) parts.push(actorShadow(playerX, playerZ, 1.14));
      for (const citizen of citizens) {
        const motion = citizen.read();
        if (!motion) continue;
        const { x, z } = motion;
        if (Math.abs(x - playerX) > 30 || Math.abs(z - playerZ) > 37 || framedStation && blocksPortrait(motion, camera, framedStation)) continue;
        citizen.paint(parts, motion, seconds, frame.reducedMotion);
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
