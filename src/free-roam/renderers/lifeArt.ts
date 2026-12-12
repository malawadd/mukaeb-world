import { sampleConversation } from '../../character/animations/conversation';
import type { ResolvedPose } from '../../character/animations/model';
import type { RoamFrame } from '../sceneTypes';
import { replacesDistrictResident } from '../districts/simulation';
import { cargoPosition, cisternServiceSupply } from '../sim/life';
import { onGround, SUPPLY_POINTS } from '../sim/lifeLayout';
import type { CargoOwner, LiveNpc } from '../sim/lifeTypes';
import type { Dialogue, Position, RoamSnapshot } from '../sim/types';
import { box, palette, placeBoxes, shade, type CubeArt } from './cubeArt';
import { roamLineSeconds } from './conversation';
import type { PropGroup } from './layoutArt';

const { amber, flame, ink, ivory, jade, rust, teal, timber } = palette;
const colors = [0x7a865a, 0x9c6652, 0x486b88, 0x9c9264, 0x786584, 0x4f8680, 0x997252, 0x6b7c5e, 0x805570, 0x5c7294];
const faces = [0xc7986d, 0x9f6e58, 0xb98978, 0xa97762, 0xb19a7c];
type ViewWindow = (x: number, z: number, radius?: number, y?: number) => boolean;

type Gesture = {
  stride: number; wave: number; seated?: boolean; carrying?: boolean; working?: boolean; lantern?: boolean;
  speech?: ResolvedPose; headwear?: readonly CubeArt[]; toolHand?: -1 | 1; load?: readonly CubeArt[];
};

export function paintCitizen(parts: CubeArt[], position: Position & { yaw: number }, color: number, face: number, gesture: Gesture, small = false) {
  const h = small ? 1.33 : 1.92;
  const { stride, wave, seated, working, lantern, speech, load } = gesture;
  const carrying = gesture.carrying || Boolean(load);
  const seat = seated ? -.26 : 0;
  const shiftX = (speech?.body.position[0] ?? 0) * .56;
  const shiftZ = ((speech?.body.position[2] ?? 0) + (speech?.body.rotation[0] ?? 0) * .23) * .56;
  const bounce = Math.abs(stride) * .055 + (speech?.body.position[1] ?? 0) * .66;
  const head = h * .49 + bounce + seat;
  const local = [
    box(0, .19 * h + seat, .01, h * .36, h * .36, h * .32, shade(color, .77)),
    box(shiftX, head, shiftZ, h * .68, h * .61, h * .59, color),
    box(shiftX, head + h * .12, h * .300 + shiftZ, h * .49, h * .31, .072, face),
    box(shiftX, head + h * .58, -.018 + shiftZ, h * .73, .11, h * .64, shade(ivory, .86)),
  ];
  if (!small) {
    local.push(box(shiftX, head + h * .522, shiftZ, h * .70, .08, h * .61, shade(color, .68)));
    local.push(box(0, .39 * h + seat, h * .161, h * .40, .095, .09, amber));
    local.push(box(-.18 * h, .222 * h + seat, h * .14, h * .095, .18, .14, shade(color, .52)));
  }
  const reaction = speech?.faceReaction;
  if (speech) {
    const mouth = reaction?.mouth ?? 0;
    local.push(box(shiftX, head + h * .212, h * .345 + shiftZ, (.082 + mouth * .033) * h,
      .018 + mouth * .082, .030, ink));
  }
  for (const side of [-1, 1]) {
    const foot = seated ? .47 : stride * side * .20;
    // A hand gripping a load or tool stays on it while the other hand gestures.
    const holding = carrying || gesture.toolHand === side;
    const hand = holding ? undefined : side < 0 ? speech?.leftHand.position : speech?.rightHand.position;
    const handX = (carrying || seated ? side * .23 * h : side * .42 * h) + (hand?.[0] ?? 0) * .42;
    const handY = (carrying ? .51 * h + bounce : .46 * h + (side > 0 ? wave : 0)) + seat + (hand?.[1] ?? 0) * .68;
    const grip = small ? .65 : .755;
    const swing = holding ? 0 : stride * side * .15;
    const handZ = (carrying || seated ? grip : .12 + swing + (working ? .22 : 0)) + (hand?.[2] ?? 0) * .67;
    local.push(box(side * .10 * h, .052 + Math.max(0, stride * side) * .15, foot, h * .14, .18, h * .18, ink));
    local.push(box(handX, handY, handZ, h * .13, h * .12, h * .13, face));
    if (!small) {
      local.push(box(handX, handY - .052, handZ - .05, h * .145, .084, h * .14, shade(color, .65)));
    }
    if (speech || !small) {
      const eye = .12 * (1 - .79 * (reaction?.blink ?? 0)) * (small ? .8 : 1);
      const eyeX = side * .11 * h + shiftX;
      local.push(box(eyeX, head + h * .328 - eye * .5, h * .345 + shiftZ, .10, eye, .036, ink));
      if (speech) local.push(box(eyeX, head + h * .382 + (reaction?.brow ?? 0) * .032,
        h * .345 + shiftZ, .124, .025, .034, shade(face, .53)));
    }
  }
  if (lantern) {
    local.push(box(.42 * h, .19, .37, .22, .23, .21, timber));
    local.push(box(.42 * h, .245, .385, .146, .137, .152, flame));
  }
  placeBoxes(parts, position, local);
  if (load) placeBoxes(parts, { ...position, y: position.y + bounce + seat }, load);
  // Brims and trim must follow the cap through the full stride and conversation pose.
  if (gesture.headwear) {
    const { x, y, z, yaw } = position;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    placeBoxes(parts, { x: x + shiftX * cos + shiftZ * sin, y: y + bounce + seat,
      z: z + shiftZ * cos - shiftX * sin, yaw }, gesture.headwear);
  }
}

function npcGesture(npc: LiveNpc, frame: RoamFrame, index: number, dialogue?: Dialogue): Gesture {
  if (dialogue) {
    const style = npc.role === 'driver' ? 'bright' : npc.role === 'keeper' ? 'steady' : 'warm';
    const speech = sampleConversation({
      seconds: frame.elapsed, lineSeconds: roamLineSeconds(dialogue, frame.elapsed), text: dialogue.text,
      role: 'speak', style, intent: 'explain', seed: index, reducedMotion: frame.reducedMotion,
    });
    return { stride: 0, wave: 0, speech };
  }
  const pulse = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 5 + index);
  const stride = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 6.9 + index * 1.7) * Math.min(1, npc.speed * .55);
  const working = npc.activity === 'tend' || npc.activity === 'load' || npc.activity === 'well' || npc.activity === 'market';
  return {
    stride, wave: working ? .13 + pulse * .14 : npc.activity === 'lantern' ? .25 : 0,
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
    if (replacesDistrictResident(world, npc.name)) continue;
    if (npc.zone !== world.zone || !within(npc.x, npc.z, 2.3, npc.y)) continue;
    const pieces: CubeArt[] = [];
    const dialogue = world.dialogue?.npcId === npc.id ? world.dialogue : undefined;
    const yaw = dialogue ? Math.atan2(world.player.x - npc.x, world.player.z - npc.z) : npc.yaw;
    paintCitizen(pieces, dialogue ? { ...npc, yaw } : npc, colors[index % colors.length], faces[index % faces.length],
      npcGesture(npc, frame, index, dialogue), npc.role === 'resident');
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
