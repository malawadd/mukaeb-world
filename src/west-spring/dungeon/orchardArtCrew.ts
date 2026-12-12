import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import type { BellrootState } from './bellroot';
import { beam, orchardGroup, orchardPigments as p } from './orchardArtKit';
import type { OrchardGraftState, OrchardSpanState } from './orchardRooms';
import { orchardFooting, orchardGraftStations, orchardSpanStations } from './orchardRoomsLayout';

type Worker = 'bashir' | 'luma';
type Pose = Position & { yaw: number };
const scarf = 0xb77b62, indigo = 0x455b75, jacket = 0x82744d, dyed = 0x997898;

function bashirKit(): CubeArt[] {
  return [
    craft(0, 2.025, .063, 1.56, .129, 1.34, indigo, 'cloth', 'dressed'),
    craft(-.12, 2.142, -.09, 1.20, .29, 1.12, indigo, 'cloth', 'dressed'),
    craft(.22, 2.405, -.21, .28, .18, .67, p.cold, 'cloth', 'dressed', .24),
    craft(0, .29, .363, .51, .52, .139, scarf, 'cloth', 'dressed'),
    craft(-.35, .447, .39, .10, .42, .102, p.reed, 'cloth', 'dressed'),
    craft(-.36, .649, .47, .15, .16, .089, p.brass, 'tile', 'dressed'),
    craft(.69, .60, .13, .251, .19, .42, p.brass, 'tile', 'dressed'),
    craft(.85, .48, .24, .077, .092, .47, p.copper, 'tile', 'dressed', .28),
  ];
}

function lumaKit(): CubeArt[] {
  const saw = [beam({ x: -.84, y: .56, z: .37 }, { x: -1.04, y: 1.19, z: .52 }, .15, .11, p.brass, 'tile')];
  for (let i = 0; i < 4; i++) saw.push(craft(-.89 - i * .036, .70 + i * .113, .456 + i * .023,
    .105, .112, .066, p.chalk, 'tile', 'dressed'));
  return [
    ...saw, craft(0, 2.047, -.056, 1.39, .25, 1.21, dyed, 'cloth', 'dressed'),
    craft(.13, 2.269, -.105, 1.105, .19, .91, dyed, 'cloth', 'dressed'),
    craft(-.56, 2.25, -.14, .106, .39, .14, p.fern, 'cloth', 'outcrop', .19),
    craft(-.57, 2.49, -.16, .18, .17, .166, p.flower, 'lamp', 'outcrop'),
    craft(0, .82, .371, .76, .16, .33, p.fern, 'cloth', 'dressed'),
    craft(.36, .45, -.36, .31, .45, .50, p.reed, 'cloth', 'outcrop'),
  ];
}

function person(worker: Worker, position: Pose, working: boolean, stride: boolean, tick: number, reduced: boolean) {
  const boxes: CubeArt[] = [], rigging = worker === 'bashir';
  const movement = reduced ? 0 : Math.sin(tick * (stride ? .244 : .112) + (rigging ? 1.21 : 0));
  paintCitizen(boxes, position, rigging ? indigo : jacket, rigging ? 0xa67560 : 0xc4936c,
    { stride: stride ? movement * .48 : 0, wave: working ? Math.max(0, movement) * .198 : movement * .047,
      working, toolHand: rigging ? 1 : -1 });
  placeBoxes(boxes, position, rigging ? bashirKit() : lumaKit());
  return orchardGroup(`crew-${worker}`, position, boxes, position.y + .88);
}

function walkTo(origin: Point, to: Point, progress: number, room: 'span' | 'graft') {
  const f = Math.max(0, Math.min(1, progress)), dx = to.x - origin.x, dz = to.z - origin.z;
  const x = origin.x + dx * f, z = origin.z + dz * f;
  return { x, y: orchardFooting(room, x, z), z, yaw: progress > 0 ? Math.atan2(dx, dz) : .39 };
}

export function spanCrew(state: OrchardSpanState, tick: number, reduced: boolean) {
  const winch = orchardSpanStations.winch, anchor = state.braceOrder?.anchor ?? state.brace;
  const origin = state.brace ? orchardSpanStations[state.brace] : { x: -4.2, z: 6.35 };
  const to = anchor ? orchardSpanStations[anchor] : origin;
  const action = state.braceOrder ? 1 - (state.braceOrder.at - tick) / 38 : anchor ? 1 : 0;
  const destination = { x: to.x - .45, z: to.z + Math.sign(to.z) * .46 };
  const travel = origin.z * to.z < 0
    ? [{ ...origin }, { x: -.88, z: origin.z }, { x: -.88, z: to.z }, destination]
    : [origin, destination];
  const run = Math.max(0, Math.min(travel.length - 1, action * (travel.length - 1)));
  const segment = Math.min(travel.length - 2, Math.floor(run));
  return [person('bashir', { x: winch.x - 1.74, y: 0, z: winch.z -.07, yaw: 1.63 }, true, false, tick, reduced),
    person('luma', walkTo(travel[segment], travel[segment + 1], run - segment, 'span'), true, !!state.braceOrder, tick, reduced)];
}

export function graftCrew(state: OrchardGraftState, tick: number, reduced: boolean) {
  const origin = { x: 3.47, z: 4.09 }, commanded = state.helperOrder;
  const fork = commanded?.fork ?? Object.entries(state.forks).find(([, stem]) => stem.bracedUntil > tick)?.[0];
  const anchor = fork && (fork === 'west' || fork === 'east' || fork === 'crown') ? orchardGraftStations.forks[fork].brace : origin;
  const target = { x: anchor.x + .31, z: anchor.z + .36 };
  const progress = commanded ? 1 - (commanded.at - tick) / 35 : fork ? 1 : 0;
  return [person('bashir', { x: -5.93, y: 0, z: 6.20, yaw: 2.43 }, true, false, tick, reduced),
    person('luma', walkTo(origin, target, progress, 'graft'), true, !!commanded, tick, reduced)];
}

export function engineCrew(state: BellrootState, reduced: boolean) {
  return state.helpers.map(helper => person(helper.job === 'winch' ? 'bashir' : 'luma', helper, state.crewOrdered,
    state.crewOrdered && state.phase === 'rig', state.tick, reduced));
}
