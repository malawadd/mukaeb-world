import type { RoamFrame } from '../sceneTypes';
import { cargoPosition, cisternServiceSupply } from '../sim/life';
import { onGround, SUPPLY_POINTS } from '../sim/lifeLayout';
import type { CargoOwner, LiveNpc } from '../sim/lifeTypes';
import type { Position, RoamSnapshot } from '../sim/types';
import { box, palette, placeBoxes, shade, type CubeArt } from './cubeArt';
import type { PropGroup } from './layoutArt';

const { amber, flame, ink, ivory, jade, rust, teal, timber } = palette;
const colors = [0x7a865a, 0x9c6652, 0x486b88, 0x9c9264, 0x786584, 0x4f8680, 0x997252, 0x6b7c5e, 0x805570, 0x5c7294];
const faces = [0xc7986d, 0x9f6e58, 0xb98978, 0xa97762, 0xb19a7c];
type ViewWindow = (x: number, z: number, radius?: number, y?: number) => boolean;

type Gesture = {
  stride: number; wave: number; seated?: boolean; carrying?: boolean; working?: boolean; lantern?: boolean;
};

export function paintCitizen(parts: CubeArt[], position: Position & { yaw: number }, color: number, face: number, gesture: Gesture, small = false) {
  const h = small ? 1.33 : 1.92;
  const { stride, wave, seated, carrying, working, lantern } = gesture;
  const seat = seated ? -.26 : 0;
  const bounce = Math.abs(stride) * .055;
  const head = h * .49 + bounce + seat;
  const local = [
    box(0, .19 * h + seat, .01, h * .36, h * .36, h * .32, shade(color, .77)),
    box(0, head, 0, h * .68, h * .61, h * .59, color),
    box(0, head + h * .12, h * .300, h * .49, h * .31, .072, face),
    box(0, head + h * .58, -.018, h * .73, .11, h * .64, shade(ivory, .86)),
  ];
  if (!small) {
    local.push(box(0, head + h * .522, .02, h * .70, .08, h * .61, shade(color, .68)));
    local.push(box(0, .39 * h + seat, h * .161, h * .40, .095, .09, amber));
    local.push(box(-.18 * h, .222 * h + seat, h * .14, h * .095, .18, .14, shade(color, .52)));
  }
  for (const side of [-1, 1]) {
    const foot = seated ? .47 : stride * side * .20;
    const handX = carrying || seated ? side * .23 * h : side * .42 * h;
    const handY = (carrying ? .51 : .46) * h + seat + (side > 0 ? wave : 0);
    const handZ = carrying ? .65 : seated ? .64 : .12 + stride * side * .15 + (working ? .22 : 0);
    local.push(box(side * .11 * h, .052 + Math.max(0, stride * side) * .15, foot, h * .14, .18, h * .18, ink));
    local.push(box(handX, handY, handZ, h * .13, h * .12, h * .13, face));
    if (!small) {
      local.push(box(handX, handY - .052, handZ - .05, h * .13, .084, h * .14, shade(color, .65)));
      local.push(box(side * .11 * h, head + h * .298, h * .345, .10, .12, .036, ink));
    }
  }
  if (lantern) {
    local.push(box(.42 * h, .19, .37, .22, .23, .21, timber));
    local.push(box(.42 * h, .245, .385, .146, .137, .152, flame));
  }
  placeBoxes(parts, position, local);
}

function npcGesture(npc: LiveNpc, frame: RoamFrame, index: number): Gesture {
  const pulse = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 5 + index);
  const stride = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 6.9 + index * 1.7) * Math.min(1, npc.speed * .55);
  const working = npc.activity === 'tend' || npc.activity === 'load' || npc.activity === 'well' || npc.activity === 'market';
  return {
    stride, wave: npc.activity === 'talk' ? .57 + pulse * .12 : working ? .13 + pulse * .14 : npc.activity === 'lantern' ? .25 : 0,
    seated: npc.activity === 'drive', carrying: npc.activity === 'carry', working, lantern: npc.activity === 'lantern',
  };
}

function crateBoxes(position: Position, helping: boolean, yaw = 0): CubeArt[] {
  const wood = helping ? 0x956c42 : 0xb28252;
  const parts: CubeArt[] = [];
  placeBoxes(parts, { ...position, yaw }, [
    box(0, 0, 0, .74, .60, .65, wood), box(0, .53, 0, .79, .091, .70, shade(wood, 1.18)),
    box(0, .045, 0, .77, .077, .675, shade(wood, .69)), box(0, .236, 0, .782, .112, .688, helping ? teal : rust),
    box(0, .248, .356, .215, .17, .06, helping ? jade : amber),
  ]);
  return parts;
}

function displayedPosition(world: RoamSnapshot, owner: CargoOwner, helping: boolean, reduced: boolean): Position {
  const position = cargoPosition(world, owner, helping);
  if (reduced || world.vehicles.shuttle.stop === null) return position;
  const { stop } = world.vehicles.shuttle;
  const oldOwner = owner === 'shuttle' && stop === 0 ? 'rack' : owner === 'crossing' && stop === 1 ? 'shuttle' : null;
  if (!oldOwner) return position;
  const eventTick = helping ? world.life.delivery.helpTick : world.life.delivery.ownerTick;
  const ratio = Math.min(1, (world.tick - eventTick) / 32);
  if (ratio >= 1) return position;
  const before = cargoPosition(world, oldOwner, helping);
  return {
    x: before.x + (position.x - before.x) * ratio,
    y: before.y + (position.y - before.y) * ratio + Math.sin(ratio * Math.PI) * .42,
    z: before.z + (position.z - before.z) * ratio,
  };
}

export function collectLivingArt(world: RoamSnapshot, frame: RoamFrame, within: ViewWindow,
  marker: (point: Position, height: number) => CubeArt[]) {
  const groups: PropGroup[] = [];
  let actors = 0, blocks = 0;
  for (const [index, npc] of world.life.npcs.entries()) {
    if (npc.zone !== world.zone || !within(npc.x, npc.z, 2.3, npc.y)) continue;
    const pieces: CubeArt[] = [];
    paintCitizen(pieces, npc, colors[index % colors.length], faces[index % faces.length], npcGesture(npc, frame, index), npc.role === 'resident');
    if (world.prompt?.id === npc.id && npc.activity !== 'talk') pieces.push(...marker(npc, 2.35));
    groups.push({ id: npc.id, x: npc.x, y: npc.y, z: npc.z, boxes: pieces });
    actors++;
  }
  if (world.zone !== 'basin') return { groups, actors, blocks };

  const { owner, helpOwner, sequence, completed } = world.life.delivery;
  for (const [help, place] of [[false, owner], [true, helpOwner]] as const) {
    if (place === 'stockpile') continue;
    const position = displayedPosition(world, place, help, frame.reducedMotion);
    if (!within(position.x, position.z, .95, position.y)) continue;
    const pieces = crateBoxes(position, help, place === 'player' ? world.player.yaw : 0);
    if (place === 'depot' && help && world.prompt?.kind === 'cargo-pickup') pieces.push(...marker(position, 1.11));
    groups.push({ id: help ? 'extra-supply' : `supply-${sequence}`, ...position, boxes: pieces });
    blocks++;
  }
  const stockpile = onGround(SUPPLY_POINTS.stockpile);
  if (completed > 1 && within(stockpile.x, stockpile.z, 1.8, stockpile.y)) {
    const amount = Math.min(4, completed - 1);
    const pile = Array.from({ length: amount }, (_, index) => crateBoxes({ ...stockpile,
      x: stockpile.x + index % 2 * .80, z: stockpile.z + (index > 1 ? -.71 : 0),
    }, false)).flat();
    groups.push({ id: 'delivered-supplies', ...stockpile, boxes: pile });
    blocks += amount;
  }
  const serviceCrate = cisternServiceSupply(world, frame.reducedMotion);
  if (serviceCrate && within(serviceCrate.x, serviceCrate.z, 1.8, serviceCrate.y)) {
    groups.push({ id: 'cistern-service-crate', ...serviceCrate, boxes: crateBoxes(serviceCrate, true) });
    blocks++;
  }
  if (world.prompt?.kind === 'cargo-drop' && world.prompt.label === 'Load the supply rack') {
    const rack = onGround(SUPPLY_POINTS.rack);
    groups.push({ id: 'supply-rack-marker', ...rack, boxes: marker(rack, 1.43) });
  }
  return { groups, actors, blocks };
}
