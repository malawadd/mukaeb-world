import type { Point } from '../../free-roam/sim/types';

export type BossRole = 'lure' | 'anchor' | 'breaker';
export type BossActor = Point & { id?: string; yaw?: number; role?: BossRole; attack?: boolean; interact?: boolean };
export type BossInput = { attack: boolean; interact: boolean };
type Companion = Required<Pick<BossActor, 'id' | 'role' | 'yaw'>> & Point;
type Phase = 'idle' | 'windup' | 'locked' | 'charge' | 'sweep' | 'exposed' | 'recover' | 'defeated';
type ConductorName = 'south' | 'west' | 'north' | 'east';

export type BossState = Point & {
  origin: Point;
  from: Point;
  target: Point;
  yaw: number;
  phase: Phase;
  tick: number;
  phaseStarted: number;
  until: number;
  stage: number;
  hits: number;
  conductor: number;
  primedUntil: number;
  helpers: readonly Companion[];
  nextStrike: Readonly<Record<string, number>>;
  struck: readonly string[];
  wavePending: boolean;
  supportUsed: boolean;
};

export type BossStep = { state: BossState; damage: number; hits: readonly string[]; notice: string | null; completed: boolean };

const conductors: readonly (Point & { id: ConductorName })[] = [
  { id: 'south', x: 0, z: 7.5 }, { id: 'west', x: -7.5, z: 0 },
  { id: 'north', x: 0, z: -7.5 }, { id: 'east', x: 7.5, z: 0 },
];
const chargeReach = 11.55, chargeWidth = 1.24, conductorReach = 2.38, groundReach = 1.10;
export const bossStrikeReach = 3.18;
const waveLead = 66, waveTravel = 92, safeSector = .57;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);
const radians = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const stepTowards = (from: Point, to: Point, speed: number): Point => {
  const length = distance(from, to);
  const fraction = length > speed ? speed / length : 1;
  return { x: from.x + (to.x - from.x) * fraction, z: from.z + (to.z - from.z) * fraction };
};

export function createBoss(origin: Point = { x: 0, z: 0 }, seed = 0): BossState {
  const offset = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) % conductors.length : 0;
  return { ...origin, origin, from: origin, target: origin, yaw: 0, phase: 'idle', tick: 0, phaseStarted: 0, until: 0,
    stage: 0, hits: 0, conductor: offset, primedUntil: 0, nextStrike: {}, struck: [], wavePending: false, supportUsed: false,
    helpers: [{ id: 'anchor', role: 'anchor', yaw: 0, x: origin.x + 2.7, z: origin.z + 6 },
      { id: 'breaker', role: 'breaker', yaw: 0, x: origin.x - 2.5, z: origin.z + 5.75 }] };
}

export function bossConductorSites(state: BossState) {
  return conductors.map(({ id, x, z }, index) => {
    const active = state.phase !== 'defeated' && index === state.conductor;
    return { id, x: x + state.origin.x, z: z + state.origin.z, active,
      primed: active && state.primedUntil > state.tick };
  });
}

export const bossCompanions = (state: BossState) => state.helpers;

function conductorAt(state: BossState) {
  const at = conductors[state.conductor];
  return { id: at.id, x: at.x + state.origin.x, z: at.z + state.origin.z };
}

export function bossBaitPad(state: BossState) {
  const site = conductorAt(state), yaw = heading(state.origin, site);
  return { x: site.x + Math.sin(yaw) * 1.85, z: site.z + Math.cos(yaw) * 1.85, yaw, width: 2.18, depth: 1.42 };
}

export function bossActionRead(state: BossState, actor: BossActor) {
  if (state.phase === 'exposed') {
    const gap = distance(actor, state);
    return `${gap.toFixed(1)}u to coil · ${strikeInReach(actor, state) ? 'In reach' : gap <= bossStrikeReach ? 'Face the coil' : 'Step inside the green marks'}`;
  }
  if (state.phase === 'windup') {
    const onLine = segmentDistance(conductorAt(state), state.from, state.target) <= groundReach;
    return onLine ? 'Charge lined up · Wait for the lock' : 'Move onto the gold pad beyond the lit conductor';
  }
  return '';
}

export function bossWave(state: BossState) {
  if (state.phase !== 'sweep') return null;
  const elapsed = state.tick - state.phaseStarted - waveLead;
  const progress = Math.max(0, Math.min(1, elapsed / waveTravel));
  const inward = state.stage === 2;
  return { radius: 1.35 + 10.5 * (inward ? 1 - progress : progress), dangerous: elapsed >= 0,
    inward, protectedYaw: heading(state.origin, conductorAt(state)), protectedAngle: safeSector };
}

export function bossObjective(state: BossState) {
  const side = conductorAt(state).id;
  switch (state.phase) {
    case 'idle': return 'Enter the court. Spot the lit conductor and keep room to dodge.';
    case 'windup': return `Take the gold pad beyond the ${side} conductor. Dodge sideways after the charge locks.`;
    case 'locked': return 'Charge line locked. Run sideways out of the line.';
    case 'charge': return 'The Guardian is charging. Stay off the marked line.';
    case 'exposed': return `Close in and strike the exposed coil. ${state.hits}/3 strikes.`;
    case 'sweep': return `Stand in the gap pointing toward the ${side} conductor. The ring ${state.stage === 2 ? 'closes in' : 'expands'}.`;
    case 'recover': return `The Guardian is returning. Move toward the ${side} conductor.`;
    case 'defeated': return 'The Guardian has yielded its three coils.';
  }
}

export function bossPrompt(state: BossState, actor: BossActor) {
  const at = conductorAt(state);
  return (state.phase === 'windup' || state.phase === 'locked') && distance(actor, at) <= conductorReach
    && state.primedUntil <= state.tick ? `Prime ${at.id} conductor` : null;
}

function phase(state: BossState, next: Phase, duration: number, patch: Partial<BossState> = {}): BossState {
  return { ...state, ...patch, phase: next, phaseStarted: state.tick, until: state.tick + duration, struck: [] };
}

function aim(state: BossState, actor: BossActor) {
  const at = conductorAt(state);
  const yaw = distance(actor, state.origin) < .35 ? heading(state.origin, at) : heading(state.origin, actor);
  return { yaw, from: state.origin, target: { x: state.origin.x + chargeReach * Math.sin(yaw),
    z: state.origin.z + chargeReach * Math.cos(yaw) } };
}

function windup(state: BossState, lure: BossActor) {
  return phase(state, 'windup', state.stage === 0 ? 165 : 146, { ...aim(state, lure), primedUntil: 0 });
}

function companions(state: BossState, player: BossActor): readonly Companion[] {
  const at = conductorAt(state);
  const yaw = heading(state.origin, at);
  const flank = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  const hand = ((player.x - state.x) * flank.x + (player.z - state.z) * flank.z) > 0 ? -1 : 1;
  const anchor = { x: at.x + flank.x * 1.95, z: at.z + flank.z * 1.95 };
  const breaker = state.phase === 'exposed' ? { x: state.x + flank.x * 1.93 * hand, z: state.z + flank.z * 1.93 * hand }
    : state.phase === 'sweep' || state.wavePending ? { x: at.x - Math.sin(yaw) * 2.2 - flank.x * 1.3, z: at.z - Math.cos(yaw) * 2.2 - flank.z * 1.3 }
      : { x: state.origin.x + flank.x * 3.65 * hand, z: state.origin.z + flank.z * 3.65 * hand };
  return state.helpers.map(helper => {
    const to = helper.role === 'anchor' ? anchor : breaker;
    const point = stepTowards(helper, to, .115);
    const face = helper.role === 'anchor' ? at : state;
    return { ...helper, ...point, yaw: heading(point, face) };
  });
}

function segmentDistance(at: Point, start: Point, end: Point) {
  const dx = end.x - start.x, dz = end.z - start.z;
  const norm = dx * dx + dz * dz;
  const t = norm > 0 ? Math.max(0, Math.min(1, ((at.x - start.x) * dx + (at.z - start.z) * dz) / norm)) : 0;
  return distance(at, { x: start.x + dx * t, z: start.z + dz * t });
}

function strikeInReach(at: BossActor, state: BossState) {
  return distance(at, state) <= bossStrikeReach && (at.yaw === undefined || distance(at, state) < .7
    || Math.abs(radians(heading(at, state) - at.yaw)) <= 1.29);
}

function recover(state: BossState, wavePending: boolean) {
  return phase(state, 'recover', 91, { wavePending, primedUntil: 0, supportUsed: false, hits: 0 });
}

type Participant = BossActor & { id: string };

function exposure(state: BossState, actors: readonly Participant[], auto: boolean) {
  const { tick, helpers } = state;
  const nextStrike = { ...state.nextStrike };
  let hits = state.hits, supportUsed = state.supportUsed;
  for (const at of actors) {
    if (!at.attack || !strikeInReach(at, state) || (nextStrike[at.id] ?? 0) > tick) continue;
    nextStrike[at.id] = tick + 29;
    hits++;
  }
  const helper = helpers.find(at => at.role === 'breaker');
  if (auto && helper && !supportUsed && tick - state.phaseStarted >= 56 && strikeInReach(helper, state)) {
    supportUsed = true;
    hits++;
  }
  if (hits < 3) return { ...state, hits, nextStrike, supportUsed };
  const stage = state.stage + 1, next = { ...state, stage, hits: 3 };
  if (stage === 3) return phase(next, 'defeated', 0);
  return recover({ ...next, conductor: (state.conductor + (stage === 1 ? 1 : 2)) % conductors.length }, true);
}

export function stepBoss(previous: BossState, player: BossActor, input: BossInput, allies?: readonly BossActor[]): BossStep {
  let state = { ...previous, tick: previous.tick + 1 };
  const playerId = player.id ?? 'player';
  const actors: Participant[] = [{ ...player, ...input, id: playerId }, ...(allies ?? []).map((ally, index) => ({ ...ally, id: ally.id ?? `member-${index}` }))];
  const lure = actors.find(at => at.role === 'lure') ?? actors[0];
  const at = conductorAt(state);
  const auto = allies === undefined;
  let notice: string | null = null;
  const hits: string[] = [];
  function harm(test: (person: Participant) => boolean) {
    for (const person of actors) if (!state.struck.includes(person.id) && !hits.includes(person.id) && test(person)) hits.push(person.id);
    if (hits.length) state = { ...state, struck: [...state.struck, ...hits] };
  }

  if (auto && state.phase !== 'idle' && state.phase !== 'defeated') state = { ...state, helpers: companions(state, player) };
  if ((state.phase === 'windup' || state.phase === 'locked') && state.primedUntil <= state.tick) {
    const manual = actors.some(person => person.interact && distance(person, at) <= conductorReach);
    const backing = auto && state.helpers.some(person => person.role === 'anchor' && distance(person, at) <= conductorReach);
    if (manual || backing) {
      state = { ...state, primedUntil: state.tick + 248 };
      if (manual) notice = `${at.id[0].toUpperCase() + at.id.slice(1)} conductor primed. Draw the charge into it.`;
    }
  }

  switch (state.phase) {
    case 'idle':
      if (distance(lure, state.origin) <= 10.9) { state = windup(state, lure); notice = bossObjective(state); }
      break;
    case 'windup':
      if (state.tick >= state.until) { state = phase(state, 'locked', 51); notice = bossObjective(state); }
      else state = { ...state, ...aim(state, lure) };
      break;
    case 'locked':
      if (state.tick >= state.until) state = phase(state, 'charge', 39);
      break;
    case 'charge': {
      const point = stepTowards(state, state.target, chargeReach / 39);
      const grounded = state.primedUntil > state.tick && segmentDistance(at, state, point) <= groundReach;
      harm(person => segmentDistance(person, state, point) <= chargeWidth);
      state = { ...state, ...point };
      if (grounded) {
        state = phase(state, 'exposed', state.stage === 2 ? 220 : 254, { hits: 0, supportUsed: false, nextStrike: {} });
        notice = 'The conductor grounded the charge. Strike the exposed coil.';
      } else if (state.tick >= state.until) {
        notice = segmentDistance(at, state.from, state.target) <= groundReach
          ? 'The conductor was cold. Prime it before the next charge.' : 'The charge missed the lit conductor. Adjust the line on the next pass.';
        state = recover(state, false);
      }
      break;
    }
    case 'exposed':
      if (state.tick >= state.until) { notice = 'The coil closed. Broken coils stay clear. Set up another charge.'; state = recover(state, false); }
      else {
        const damaged = exposure(state, actors, auto);
        if (damaged.stage > state.stage) notice = damaged.phase === 'defeated' ? bossObjective(damaged)
          : `Coil ${damaged.stage} broke. Look to the next conductor for a gap in the ring.`;
        state = damaged;
      }
      break;
    case 'recover': {
      const point = stepTowards(state, state.origin, .169);
      state = { ...state, ...point, yaw: distance(state, state.origin) > .03 ? heading(state, state.origin) : state.yaw };
      if (state.tick >= state.until) {
        state = state.wavePending ? phase(state, 'sweep', waveLead + waveTravel, { wavePending: false }) : windup(state, lure);
        notice = bossObjective(state);
      }
      break;
    }
    case 'sweep': {
      const wave = bossWave(state)!;
      if (wave.dangerous) harm(person => Math.abs(distance(person, state.origin) - wave.radius) <= .82
        && Math.abs(radians(heading(state.origin, person) - wave.protectedYaw)) > safeSector);
      if (state.tick >= state.until) { state = windup(state, lure); notice = bossObjective(state); }
      break;
    }
    case 'defeated': break;
  }

  if (!notice && input.attack && state.phase !== 'exposed' && state.phase !== 'defeated' && strikeInReach(player, state)) {
    notice = 'The shell deflects the blade. Ground a charge to open a coil.';
  }
  return { state, hits, damage: Number(hits.includes(playerId)), notice, completed: state.phase === 'defeated' };
}
