import { supportBelow } from '../sim/spineSurfaces';
import { northwatchRelayWalk } from '../sim/spineTerrain';
import type { Position } from '../sim/types';
import type { DistrictId, DistrictRun } from './model';

const refuge = { x: -126.4, z: -76.7, y: 22.4 };
const highTrail = [refuge, { x: -128, z: -77, y: 22.4 }, { x: -128, z: -95, y: 35.8 },
  { x: -128, z: -98, y: 35.8 }];
const leeTrail = [refuge, ...northwatchRelayWalk.points.slice(1)];
const weatherDeck = { x: 111, z: -130, y: 43 };
const summit = { x: 140, z: -148, y: 58 };
const directFlight = [weatherDeck, { x: 115, z: -134, y: 58 }, { x: 136, z: -145, y: 64 }, summit];
const shelteredFlight = [weatherDeck, { x: 108, z: -133, y: 55 }, { x: 99, z: -146, y: 55 },
  { x: 100, z: -147, y: 51 }, { x: 101, z: -149, y: 61 }, { x: 136, z: -148, y: 64 }, summit];

function route(points: readonly Position[], speed: number) {
  let duration = 0;
  const legs = points.slice(1).map((to, index) => {
    const from = points[index];
    const durationTicks = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * 60 / speed);
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    const leg = { from, to, begins: duration, durationTicks, yaw };
    duration += durationTicks;
    return leg;
  });
  return { legs, duration, speed };
}

const high = route(highTrail, 3.1);
const lee = route(leeTrail, 2.4);
const direct = route(directFlight, 7.5);
const sheltered = route(shelteredFlight, 6);

export function dispatchPose(id: DistrictId, run: DistrictRun, tick: number) {
  if (run.finishedTick === undefined || (id !== 'northwatch' && id !== 'ridge')) return undefined;
  const flight = id === 'ridge';
  const airRoute = run.facts.advisory === 'sheltered' ? sheltered : direct;
  const groundRoute = run.facts.signal === 'high' ? high : lee;
  const trip = flight ? airRoute : groundRoute;
  const elapsed = tick - run.finishedTick - 96;
  const arrived = elapsed >= trip.duration;
  const leg = trip.legs.find(({ begins, durationTicks }) => begins + durationTicks > elapsed) ?? trip.legs.at(-1)!;
  const portion = Math.max(0, Math.min(1, (elapsed - leg.begins) / leg.durationTicks));
  const x = leg.from.x + (leg.to.x - leg.from.x) * portion;
  const z = leg.from.z + (leg.to.z - leg.from.z) * portion;
  const height = leg.from.y + (leg.to.y - leg.from.y) * portion;
  const speed = elapsed < 0 || arrived ? 0 : trip.speed;
  const air = flight && elapsed >= 0 && !arrived;
  const y = air ? height : supportBelow('basin', x, z, height + .41).y;
  return { x, y, z, yaw: leg.yaw, speed, air, arrived };
}
