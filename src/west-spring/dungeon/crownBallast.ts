import { crownCableRails, crownCableStud, crownClamp, crownDistance, crownHeight, crownLaneNames, crownLanes, crownLayout, crownNear, crownOther, crownOutletSide, crownSign,
  type CrownActor, type CrownLane, type CrownRoute } from './crownLayout';
import { crownChange, crownRack, type CrownBallast, type CrownState } from './crownState';

export function crownCarried(state: CrownState, actorId: string) {
  return state.ballast.find(ballast => ballast.owner === actorId);
}

export function crownDropRail(actor: CrownActor): CrownLane | null {
  if (Math.abs(actor.x) > crownLayout.riggerX) return null;
  return crownLanes.find(lane => Math.abs(crownLayout.rows[lane] - actor.z) <= 1.64) ?? null;
}

export function crownNearestLoose(state: CrownState, actor: CrownActor) {
  return state.ballast.filter(ballast => !ballast.owner && ballast.status !== 'caught' && crownNear(actor, ballast, 2.06))
    .sort((a, b) => crownDistance(actor, a) - crownDistance(actor, b))[0];
}

export function crownGrip(state: CrownState, actor: CrownActor, item: CrownBallast): CrownState {
  return crownChange(state, item.id, ballast => ({ ...ballast, owner: actor.id, status: 'carried', velocity: 0, outlet: null, cableReleasedTick: undefined }));
}

const roomInRail = (state: CrownState, id: string, lane: CrownLane, x: number) => !state.ballast.some(ballast =>
  ballast.id !== id && !ballast.owner && ballast.lane === lane && Math.abs(ballast.x - x) < 1.16);

export function crownDrop(state: CrownState, actor: CrownActor, item: CrownBallast): CrownState {
  const lane = crownDropRail(actor);
  if (!lane) return { ...state, notice: 'Set the ballast in a marked rail within the center loading lane.' };
  const z = crownLayout.rows[lane], x = actor.x;
  if (!roomInRail(state, item.id, lane, x)) {
    return { ...state, notice: 'Give that ballast room to slide. Load another lane or set this one more than a step away.' };
  }
  return { ...crownChange(state, item.id, ballast => ({ ...ballast, x, z, lane, y: crownHeight(x, z, state),
    owner: null, status: 'loose', velocity: 0, outlet: null, capturedTick: null, cableReleasedTick: undefined })),
    notice: 'Ballast in the rail. It will roll toward the blade’s marked outlet.' };
}

function tetherStud(state: CrownState, item: CrownBallast) {
  const lane = item.lane;
  if (state.options.dispatch !== 'cable' || state.cycle !== 1 || (state.phase !== 'rig' && state.phase !== 'tell') ||
    item.material !== 'cable cradle' || item.status !== 'loose' || !crownCableRails.some(rail => rail === lane) || !lane) return;
  const outlet: CrownRoute = item.x < 0 ? 'public' : 'service';
  const point = crownCableStud(lane, outlet);
  if (Math.abs(point.x - item.x) <= crownLayout.cableStudReach) return { point, outlet, lane };
}

export function crownBraceTool(state: CrownState, item: CrownBallast | undefined) {
  if (!item?.lane || Math.abs(item.velocity) > 1.25) return;
  if (item.status === 'chocked') return 'Lift the chock';
  if (item.status === 'tethered') return 'Unhook the cable cradle';
  const stud = tetherStud(state, item);
  return stud ? `Tether the cradle to the ${crownOutletSide(stud.outlet)} stud` : 'Chock this weight';
}

export const crownTetheredCradle = (state: CrownState, lane: CrownLane) => state.ballast.find(item =>
  item.material === 'cable cradle' && item.lane === lane && item.status === 'tethered');
export function crownHasReturnCradle(state: CrownState, lane: CrownLane) {
  const crate = crownTetheredCradle(state, lane);
  return !!crate && !!state.gate && Math.sign(crate.x) === crownSign(crownOther(state.gate));
}

export function crownChock(state: CrownState, actor: CrownActor) {
  const ballast = crownNearestLoose(state, actor);
  if (!ballast?.lane || Math.abs(ballast.velocity) > 1.25) return state;
  if (ballast.status === 'tethered') return { ...crownChange(state, ballast.id, value => ({ ...value, status: 'loose' })),
    notice: 'Cradle unhooked. Move it to another stud or use an ordinary chock.' };
  const stud = tetherStud(state, ballast);
  if (stud) {
    const { point, outlet, lane } = stud;
    if (!roomInRail(state, ballast.id, lane, point.x)) return { ...state, notice: 'Clear the weight beside that stud before hooking the cradle.' };
    const side = crownOutletSide(outlet), returnOutlet = state.gate && crownOther(state.gate);
    return { ...crownChange(state, ballast.id, value => ({ ...value, ...point, y: crownHeight(point.x, point.z, state), status: 'tethered', velocity: 0 })),
      notice: returnOutlet && returnOutlet !== outlet ? `Tethered at the ${side} stud. For this blade, move it to the ${crownOutletSide(returnOutlet)} stud to reach the return catch.`
        : `Tethered on the ${crownLaneNames[lane]} at the ${side} stud. The ratchet will release into the reversing backwash.` };
  }
  const status = ballast.status === 'chocked' ? 'loose' : 'chocked';
  return { ...crownChange(state, ballast.id, value => ({ ...value, status, velocity: 0 })),
    notice: status === 'chocked' ? 'Chock down. That weight braces the rail instead of sliding.' : 'Chock clear. That weight is free to roll again.' };
}

function coverActor(ballast: CrownBallast, actor: CrownActor) {
  const yaw = actor.yaw ?? 0;
  return { ...ballast, x: actor.x + Math.sin(yaw) * .74, z: actor.z + Math.cos(yaw) * .74, y: actor.y + 1.14 };
}

export function crownMoveCarried(state: CrownState, actors: readonly CrownActor[]): CrownState {
  const ballast = state.ballast.map(item => {
    if (!item.owner) return item;
    const actor = actors.find(candidate => candidate.id === item.owner);
    return actor ? coverActor(item, actor) : crownRack(state.options, state).find(entry => entry.id === item.id)!;
  });
  return { ...state, ballast };
}

export function crownQualifies(state: CrownState, ballast: CrownBallast, route: CrownRoute) {
  if (state.options.dispatch === 'cable' && state.cycle === 2 && state.records[1]?.cableCatch && ballast.material === 'cable cradle') return true;
  const supports = state.options.dispatch === (route === 'public' ? 'refuge' : 'express');
  if (route === 'public') return ballast.mass >= (supports ? .86 : 1.35);
  return ballast.mass <= (supports ? 1.55 : 1.40);
}

function roll(state: CrownState, item: CrownBallast, occupied: Set<string>): CrownBallast {
  const lane = item.lane;
  if (item.status !== 'loose' || !lane) return { ...item, y: lane ? crownHeight(item.x, item.z, state) : item.y };
  const acceleration = state.tilt * (8.35 + (state.threat?.outlet === 'service' && state.options.dispatch === 'express' ? .85 : 0));
  const velocity = crownClamp((item.velocity + acceleration / 60) * .985, -8.3, 8.3);
  let x = item.x + velocity / 60;
  const blocker = state.ballast.find(other => other.id !== item.id && other.lane === lane && (other.status === 'chocked' || other.status === 'tethered') &&
    (other.x - item.x) * Math.sign(velocity) > 0 && Math.abs(other.x - x) < .91);
  if (blocker) {
    x = blocker.x - Math.sign(velocity) * .91;
    return { ...item, x, velocity: 0, y: crownHeight(x, item.z, state) };
  }
  if (Math.abs(x) < crownLayout.catchX) return { ...item, x, velocity, y: crownHeight(x, item.z, state) };
  const outlet = x > 0 ? 'service' : 'public', key = `${lane}:${outlet}`, slot = crownSign(outlet) * crownLayout.catchX;
  if (occupied.has(key)) {
    x = slot - crownSign(outlet) * .92;
    return { ...item, x, velocity: 0, y: crownHeight(x, item.z, state) };
  }
  occupied.add(key);
  return { ...item, x: slot, y: crownHeight(slot, item.z, state), velocity: 0, outlet, status: 'caught' as const, capturedTick: state.tick };
}

export function crownRollBallast(state: CrownState): CrownState {
  const release = state.options.dispatch === 'cable' && state.phase === 'sweep' && state.plan?.echo && state.boss.mode === 'push' &&
    crownTetheredCradle(state, state.plan.second);
  const staged = release ? { ...crownChange(state, release.id, item => ({ ...item, status: 'loose', cableReleasedTick: state.tick })),
    notice: 'The ratchet let go. Watch the cable cradle race the backwash into the opposite catch.' } : state;
  const occupied = new Set(staged.ballast.filter(item => item.status === 'caught').map(item => `${item.lane}:${item.outlet}`));
  return { ...staged, ballast: staged.ballast.map(item => roll(staged, item, occupied)) };
}
