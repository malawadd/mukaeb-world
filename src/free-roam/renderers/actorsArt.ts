import type { RoamFrame } from '../sceneTypes';
import { collectDistrictActors } from '../districts/districtActors';
import { POINTS } from '../sim/layout';
import { hasMarketGate, marketGate } from '../sim/marketGate';
import { spineCarriedToken } from '../sim/field/content';
import { ROAM_STEP } from '../sim/movement';
import { saltFreightPosition } from '../sim/saltFreight';
import { groundHeight } from '../sim/terrain';
import type { BreakableState, Position, RoamSnapshot } from '../sim/types';
import { box, palette, placeBoxes, shade, type CubeArt } from './cubeArt';
import type { PropGroup } from './layoutArt';
import { collectLivingArt } from './lifeArt';
import { collectFieldActors } from './fieldActorArt';
import { marketGateArt } from './marketGateArt';
import { paintVehicle, paintWindframe } from './vehicleArt';
import { collectWorkTraffic } from './workCrewArt';

type ViewWindow = (x: number, z: number, radius?: number, y?: number) => boolean;
const { amber, flame, ink, ivory, jade, rust, shale, teal, timber } = palette;

function dungeonProp(prop: BreakableState) {
  const { x, y, z, h, w, d, kind } = prop;
  if (kind === 'pot') {
    const ceramic = prop.health < prop.maxHealth ? 0xb5674d : 0xa87755;
    return [box(x, y, z, w * .73, h * .18, d * .73, shade(ceramic, .82)),
      box(x, y + h * .14, z, w, h * .57, d, ceramic),
      box(x, y + h * .71, z, w * .68, h * .27, d * .68, ivory),
      box(x, y + h * .91, z, w * .51, h * .08, d * .50, ink)];
  }
  if (kind === 'crate') {
    const wood = prop.health < prop.maxHealth ? 0x987052 : 0xa97951;
    return [box(x, y, z, w, h, d, wood), box(x, y + h * .13, z, w + .035, .096, d + .033, shade(wood, .68)),
      box(x, y + h * .78, z, w + .035, .13, d + .033, shade(wood, 1.29)),
      box(x, y + h * .48, z + d * .50, w * .78, .11, .055, ivory)];
  }
  const blocks: CubeArt[] = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 5; i++) {
      const tone = shade(prop.health < prop.maxHealth ? 0xac6852 : 0xb6855d, .84 + (row * 3 + i) % 5 * .079);
      blocks.push(box(x + (i - 2) * w / 5, y + row * h / 4, z + (i % 2 === 0 ? .055 : 0), w / 5 - .025, h / 4 - .020, d, tone));
    }
  }
  blocks.push(box(x, y + h * .52, z + d * .52, .37, .35, .14, flame, .76));
  return blocks;
}

function monsterShards(parts: CubeArt[], position: Position, age: number, color: number, reduced: boolean) {
  if (age > 34 || (reduced && age > 13)) return;
  for (let i = 0; i < (reduced ? 3 : 7); i++) {
    const angle = (i * 2.4 + .5), travel = (reduced ? .3 : age * .05) * (1 + i % 3 * .23);
    const arc = reduced ? .36 : Math.max(.02, .27 + age * .098 - age * age * .0035);
    parts.push(box(position.x + Math.cos(angle) * travel, position.y + arc, position.z + Math.sin(angle) * travel,
      .16 + i % 3 * .055, .18, .21, i % 3 ? color : flame, angle + age * .07));
  }
}

function markerParts(target: Position, frame: RoamFrame, height: number): CubeArt[] {
  const y = target.y + height + (frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 3.3) * .13);
  return [box(target.x, y, target.z, .41, .42, .12, teal, Math.PI / 4),
    box(target.x, y + .11, target.z + .09, .23, .23, .052, flame, Math.PI / 4)];
}

export function collectActors(world: RoamSnapshot, frame: RoamFrame, within: ViewWindow) {
  const living = collectLivingArt(world, frame, within, (point, height) => markerParts(point, frame, height));
  const field = collectFieldActors(world, frame, within);
  const district = collectDistrictActors(world, frame, within);
  const groups: PropGroup[] = [...living.groups, ...field.groups, ...district.groups];
  const traffic: CubeArt[] = [];
  let actors = 1 + district.actors + living.actors + field.actors, carts = 0, blocks = living.blocks + field.blocks;
  const { zone, player, tick } = world;
  const visualTime = frame.elapsed;
  const append = (id: string, position: Position, pieces: CubeArt[]) => groups.push({ id, ...position, boxes: pieces });
  if (zone === 'basin') {
    if (hasMarketGate(world) && within(marketGateArt.x, marketGateArt.z, 3.4, marketGateArt.y)) {
      groups.push(marketGateArt);
      blocks++;
      if (world.prompt?.kind === 'market') {
        const { x, y, z } = marketGate;
        append('market-gate-marker', { x, y, z }, markerParts(marketGate, frame, 3.22));
      }
    }
    for (const type of ['horse', 'cart', 'shuttle'] as const) {
      const vehicle = world.vehicles[type];
      if (!within(vehicle.x, vehicle.z, 3.8, vehicle.y)) continue;
      const pieces: CubeArt[] = [];
      paintVehicle(pieces, vehicle, type, visualTime, frame.reducedMotion);
      if (type === 'cart' && frame.districtCargoLoaded) {
        placeBoxes(pieces, vehicle, [box(0, 1.08, -1.28, .88, .48, .78, timber),
          box(0, 1.55, -1.28, .91, .09, .81, ivory),
          box(0, 1.19, -1.28, .93, .07, .82, jade)]);
      }
      const selected = world.prompt?.kind === (type === 'cart' ? 'drive' : type === 'shuttle' ? 'board' : 'horse');
      if (selected) pieces.push(...markerParts(vehicle, frame, type === 'shuttle' ? 2.83 : 2.66));
      append(type, vehicle, pieces);
      if (type === 'horse') actors++;
      else carts++;
    }

    const freight = world.life.saltFreight.cart;
    if (within(freight.x, freight.z, 3.8, freight.y)) {
      const pieces: CubeArt[] = [];
      paintVehicle(pieces, freight, 'cart', visualTime, frame.reducedMotion, jade);
      append('spine-salt-wagon', freight, pieces);
      carts++;
    }
    const salt = saltFreightPosition(world, frame.reducedMotion);
    if (within(salt.x, salt.z, 1.4, salt.y)) {
      append('spine-salt-cargo', salt, [box(salt.x, salt.y, salt.z, .74, .5, .73, timber),
        box(salt.x, salt.y + .48, salt.z, .8, .11, .78, ivory), box(salt.x, salt.y + .21, salt.z, .77, .09, .76, jade)]);
      blocks++;
    }

    const token = spineCarriedToken(world);
    if (token) {
      const offset = token === 'ribbon-spool' ? .46 : .38;
      const x = player.x + Math.cos(player.yaw) * offset, z = player.z - Math.sin(player.yaw) * offset;
      const y = player.y + .62;
      const color = token === 'ribbon-spool' ? rust : teal;
      append('spine-carried-token', { x, y, z }, [box(x, y, z, .22, .22, .23, color, player.yaw),
        box(x, y + .18, z, .25, .04, .25, amber, player.yaw)]);
    }

    if (player.ride === 'flight') {
      const pieces: CubeArt[] = [];
      paintWindframe(pieces, player, visualTime, frame.reducedMotion);
      append('windframe', player, pieces);
    }
    if (world.prompt?.kind === 'enter') {
      const point = POINTS.portal;
      const position = { ...point, y: groundHeight(point.x, point.z) };
      append('portal', position, markerParts(position, frame, 2.85));
    }
    const crews = collectWorkTraffic(traffic, player, tick * ROAM_STEP, frame, within);
    actors += crews.actors;
    carts += crews.carts;
  } else {
    for (const monster of world.monsters) {
      if (!within(monster.x, monster.z, 2.4, monster.y)) continue;
      const pieces: CubeArt[] = [];
      if (monster.mode === 'defeated') {
        monsterShards(pieces, monster, tick - monster.modeTick, shale, frame.reducedMotion);
      } else {
        const signaled = monster.mode === 'windup';
        const hit = monster.hitTick !== null && tick - monster.hitTick < 9;
        const body = hit ? flame : signaled ? 0xb78858 : 0x7d7060;
        const stride = frame.reducedMotion ? 0 : Math.sin(visualTime * 7.2 + monster.patrolIndex) * Math.min(1, monster.speed * .30);
        const local = [box(0, .33, 0, 1.24, 1.12, 1.20, body), box(0, 1.33, 0, 1.30, .13, 1.21, shade(body, 1.26)),
          box(0, .70, .623, .77, .51, .069, ink), box(0, .68, .673, .18, .12, .04, rust)];
        for (const side of [-1, 1]) {
          local.push(box(side * .24, .98, .68, .14, .11, .052, signaled ? 0xff8050 : amber));
          local.push(box(side * .75, .61 + (signaled ? .32 : 0), .21 + stride * side * .14, .34, .25, .29, shade(body, .85)));
          local.push(box(side * .36, Math.max(0, stride * side * .12), stride * side * .11, .30, .25, .39, ink));
        }
        placeBoxes(pieces, monster, local);
        actors++;
      }
      if (pieces.length) append(monster.id, monster, pieces);
    }
    for (const object of world.breakables) {
      if (!within(object.x, object.z, 2.8, object.y)) continue;
      if (!object.broken) {
        append(object.id, object, dungeonProp(object));
        blocks++;
      } else if (object.brokenTick !== null) {
        const shards: CubeArt[] = [];
        monsterShards(shards, object, tick - object.brokenTick, 0xb1825c, frame.reducedMotion);
        if (shards.length) append(`${object.id}:debris`, object, shards);
      }
    }
    if (world.prompt?.kind === 'exit') {
      const position = { ...POINTS.dungeonExit, y: 0 };
      append('exit', position, markerParts(position, frame, 2.3));
    }
  }
  return { groups, traffic, actors, carts, blocks };
}
