import type { BossId, GearId } from '../catalog';
import { distance, hpMax, say, spark, unit, type GameState, type Input, type Mark, type Point } from '../game/model';
import { advanceMove } from '../game/moves';
import { createSanctum, sanctumHint, activeSeal } from '../game/sanctum';
import { createGame, stepGame } from '../game/world';
import { bridge, bridgePoint, buildRoute, heightAt, type Route } from './routes';
import { stepDanger, type Danger } from './perils';

export type Trip = {
  route: Route;
  state: GameState;
  room: number;
  unlocked: number;
  altitude: number;
  opening: number;
  danger?: Danger;
  reveal: number;
  entered: number;
  nextWave: number;
  nodes: Mark[][];
  remembered: boolean;
};

export function beginTrip(id: BossId, gear: GearId, direct: boolean): Trip {
  const route = buildRoute(id);
  const s = direct ? createSanctum(id, gear) : createGame(id, gear, false);
  const nodes = route.targets.map(points => points.map(p => ({ ...p, value: 0 })));
  if (!direct) {
    s.player = { x: 0, z: 165 };
    s.marks = [];
  }
  return { route, state: s, remembered: false, room: direct ? 4 : 0, unlocked: direct ? 3 : 0,
    altitude: direct ? 0 : route.sites[0].y, opening: 0, reveal: direct ? 1.75 : 0, entered: 0, nextWave: 3, nodes };
}

export function retry(trip: Trip) {
  const { room, state, route } = trip;
  const restored = beginTrip(state.id, state.gear, room === 4);
  restored.remembered = trip.remembered;
  if (room === 4 || room === 0) return restored;
  const site = route.sites[room];
  restored.room = room;
  restored.altitude = site.y;
  restored.unlocked = room - 1;
  restored.state.player = { x: site.x, z: site.z + 8 };
  for (let i = 1; i < room; i++) restored.nodes[i].forEach(mark => { mark.value = 1; });
  restored.state.marks = restored.nodes[room];
  return restored;
}

const verbs = {
  gloves: 'Dash through the wind bells', gauntlets: 'Ring the stone drums with a hand action',
  cannon: 'Trace the golden constellation in order', frost: 'Glide over the mirror shards',
  bloom: 'Stand still at each bud to water it', sun: 'Light the sun seals before dusk',
  magnet: 'Follow the lit poles against the pull',
};

const inscriptions: Record<BossId, string> = {
  gloves: 'Nimbo rang this bell for the last lost lamb.',
  gauntlets: 'Tamm beat time here for the night shift.',
  cannon: 'Caravans once steered by Suhail’s wake.',
  frost: 'Rime kept the last spring cold through seven droughts.',
  bloom: 'Under Sila’s roots, a seed from every orchard sleeps.',
  sun: 'At noon, Aten’s shadow opened the sluices.',
  magnet: 'The first rail ran north along Qutb’s claw.',
};

export function markedHall(trip: Trip) {
  return trip.room > trip.unlocked ? trip.room : trip.room + 1;
}

export function direction(trip: Trip): Point | undefined {
  const { room, state: s, route, unlocked } = trip;
  if (s.sanctum) {
    const targets = s.sanctum.seals.filter((_, i) => activeSeal(s, i));
    return targets.sort((a, b) => distance(s.player, a) - distance(s.player, b))[0] ?? s.boss;
  }
  if (room > unlocked) {
    const pending = s.marks.filter(m => m.value < 1);
    if (s.id === 'cannon' || s.id === 'magnet') return pending[0];
    return pending.sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
  }
  const { start, end } = bridge(route, room);
  return bridgePoint(route, room, Math.max(end, Math.min(start, s.player.z - 6)));
}

export function prompt(trip: Trip) {
  const { room, route, state: s } = trip;
  if (s.sanctum) return sanctumHint(s) ?? s.pattern?.name;
  if (room <= trip.unlocked) return 'Cross to ' + route.sites[room + 1].name;
  return verbs[s.id];
}

function awaken(trip: Trip, hit: boolean, dt: number) {
  const s = trip.state;
  if (s.trialTime > 0 && (s.trialTime -= dt) <= 0) {
    s.marks.forEach(m => { m.value = 0; });
    s.trialTime = 0;
    say(s, 'Dusk fell · try the circuit again');
  }
  for (const m of s.marks) {
    if (m.value === 1) continue;
    const near = distance(m, s.player) < (s.id === 'gauntlets' ? 3.1 : 1.8);
    if (s.id === 'bloom') {
      m.value = Math.max(0, Math.min(1, m.value + dt * (near && s.speed < .5 ? 1.3 : -.51)));
    } else if (near) {
      if (s.id === 'gloves' && s.dash <= 0) continue;
      if (s.id === 'gauntlets' && !hit) continue;
      m.value = 1;
    }
    if (m.value === 1) {
      spark(s, 'seal', m);
      if (s.id === 'sun' && !s.trialTime) s.trialTime = 14;
    }
    if (s.id === 'cannon' || s.id === 'magnet') break;
  }
  if (s.marks.every(m => m.value === 1)) {
    trip.unlocked = trip.room;
    trip.danger = undefined;
    trip.opening = 1.1;
    s.trialTime = 0;
    s.hp = Math.min(hpMax, s.hp + 1);
    say(s, 'The crossing rises', 1.65);
  }
}

function walk(trip: Trip, dx: number, dz: number) {
  const { route, state: s } = trip;
  const last = trip.unlocked - Number(trip.opening > .12);
  const move = (x: number, z: number) => {
    const height = heightAt(route, { x, z }, last);
    if (height === undefined) return false;
    s.player.x = x;
    s.player.z = z;
    trip.altitude = height;
    return true;
  };
  if (move(s.player.x + dx, s.player.z + dz)) return;
  if (!move(s.player.x + dx, s.player.z)) s.velocity.x = 0;
  if (!move(s.player.x, s.player.z + dz)) s.velocity.z = 0;
}

function travel(trip: Trip, input: Input, dt: number) {
  const s = trip.state;
  const moving = !!(input.x || input.z);
  const span = bridge(trip.route, trip.room);
  const crossing = s.player.z <= span.start + .65 && s.player.z >= span.end;
  const follow = crossing && input.z && Math.abs(input.x) < .07;
  const dir = follow ? unit(-input.z * span.dx / span.length, input.z) : unit(input.x, input.z);
  if (input.action === 'dash' && !s.cooldown) {
    s.direction = moving ? dir : { x: Math.sin(s.facing), z: Math.cos(s.facing) };
    s.cooldown = .84;
    s.dash = .32;
    s.move = undefined;
    s.velocity = { x: 0, z: 0 };
    s.queue.length = 0;
    spark(s, 'dodge', s.player);
  } else if (input.action && input.action !== 'dash' && s.queue.length < 2) s.queue.push(input.action);
  const hit = advanceMove(s, dt);
  const facing = s.dash > 0 ? s.direction : dir;
  if (moving || s.dash) {
    const change = Math.atan2(facing.x, facing.z) - s.facing;
    s.facing += Math.atan2(Math.sin(change), Math.cos(change)) * (1 - Math.exp(-22 * dt));
  }
  const ice = s.id === 'frost' && trip.room > trip.unlocked;
  const rate = 1 - Math.exp(-dt * (ice ? 4 : 21));
  const speed = s.move ? 4.6 : 8.5;
  s.velocity.x += (dir.x * speed - s.velocity.x) * rate;
  s.velocity.z += (dir.z * speed - s.velocity.z) * rate;
  const velocity = s.dash > 0 ? { x: facing.x * 16, z: facing.z * 16 } : s.velocity;
  const drift = stepDanger(trip);
  walk(trip, (velocity.x + drift) * dt, velocity.z * dt);
  s.speed = Math.hypot(velocity.x, velocity.z);
  s.step += dt * s.speed;
  if (!trip.remembered && s.mode === 'trial' && distance(s.player, trip.route.spring) < 2.2) {
    trip.remembered = true;
    s.hp = hpMax;
    spark(s, 'heal', s.player);
    say(s, inscriptions[s.id], 5);
  }
  if (trip.room > trip.unlocked && s.mode === 'trial') awaken(trip, hit, dt);
}

function enter(trip: Trip) {
  const s = trip.state;
  const site = trip.route.sites[trip.room + 1];
  if (s.player.z > site.z + site.d / 2 - .8) return;
  trip.room++;
  trip.entered = s.time;
  trip.nextWave = s.time + 2;
  s.marks = trip.nodes[trip.room];
  s.charge = 100;
  if (trip.room === 4) {
    const fight = createSanctum(s.id, s.gear);
    fight.time = s.time;
    fight.player = s.player;
    trip.state = fight;
    trip.altitude = 0;
    trip.reveal = 2.2;
  }
}

export function tickTrip(trip: Trip, input: Input, seconds: number) {
  for (let remaining = seconds; remaining > 1e-8; remaining -= 1 / 60) {
    const dt = Math.min(remaining, 1 / 60);
    const s = trip.state;
    if (trip.reveal > 0) {
      s.time += dt;
      trip.reveal = Math.max(0, trip.reveal - dt);
      if (input.action) trip.reveal = 0;
      else continue;
    }
    if (s.sanctum || s.mode === 'lost') {
      stepGame(s, input, remaining);
      return;
    }
    s.time += dt;
    for (const key of ['dash', 'cooldown', 'invincible', 'hurt', 'shake', 'toastTime', 'combo'] as const) {
      s[key] = Math.max(0, s[key] - dt);
    }
    if (!s.combo) { s.chain = 0; s.previous = undefined; }
    for (const fx of s.sparks) fx.age += dt;
    while (s.sparks[0]?.age > .68) s.sparks.shift();
    trip.opening = Math.max(0, trip.opening - dt);
    travel(trip, input, dt);
    if (s.mode === 'trial') enter(trip);
    if (input.action) input = { x: input.x, z: input.z };
  }
}
