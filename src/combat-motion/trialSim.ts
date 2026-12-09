import type { Vec3 } from '../vfx/model';
import { trialActor, trialContact } from './trialPose';

export type TrialRole = 'player' | 'dad';
export type TrialActionId = 'sword-slash-out' | 'sword-slash-return' | 'sword-heavy-overhead' | 'sword-riposte' | 'sword-running-cut'
  | 'dodge-left' | 'dodge-right' | 'dodge-backstep' | 'guard-block-recoil' | 'guard-parry' | 'flinch';
export type TrialEventKind = 'hit' | 'whiff' | 'block' | 'parry' | 'evade';
export type TrialAction = {
  id: TrialActionId; age: number; duration: number; contact?: number; result?: TrialEventKind;
  resolved: boolean; yaw: number; side: number;
};
export type TrialFighter = {
  x: number; z: number; yaw: number; vx: number; vz: number; phase: number; motionTick: number; health: number;
  guard: number; guardTicks: number; action: TrialAction | null; previousAction?: TrialAction; transitionAge: number;
};
export type TrialEvent = { tick: number; kind: TrialEventKind; actor: TrialRole; at: Vec3 };
export type TrialInput = { forward?: number; strafe?: number; attack?: boolean; guard?: boolean; dodge?: boolean };
export type TrialState = {
  tick: number; player: TrialFighter; dad: TrialFighter; hitstop: number; event: TrialEvent | null;
  outcome: 'active' | 'won' | 'lost'; attackBuffer: number; dodgeBuffer: number; riposteTicks: number;
  dadWait: number; dadAttacks: number; dadReset: boolean;
};

export const TRIAL_HEALTH = { player: 5, dad: 6 } as const;
export const trialStartGap = 2.55;
const minimumSeparation = 1.58;
const bufferTicks = 6;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
const distance = (a: TrialFighter, b: TrialFighter) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a: TrialFighter, b: TrialFighter) => Math.atan2(b.x - a.x, b.z - a.z);

function fighter(z: number, yaw: number, health: number): TrialFighter {
  return { x: 0, z, yaw, health, vx: 0, vz: 0, guard: 0, guardTicks: 0, phase: 0, motionTick: 0, action: null, transitionAge: 0 };
}

export function createTrial(gap = trialStartGap): TrialState {
  return {
    tick: 0, player: fighter(0, 0, TRIAL_HEALTH.player), dad: fighter(gap, Math.PI, TRIAL_HEALTH.dad),
    hitstop: 0, event: null, outcome: 'active', attackBuffer: 0, dodgeBuffer: 0, riposteTicks: 0,
    dadWait: 36, dadAttacks: 0, dadReset: false,
  };
}

function setAction(actor: TrialFighter, action: TrialAction | null): TrialFighter {
  return { ...actor, action, previousAction: actor.action ?? undefined, transitionAge: 0 };
}

function start(actor: TrialFighter, id: TrialActionId, duration: number, contact?: number, side = 0) {
  return setAction(actor, { id, age: 0, duration, contact, yaw: actor.yaw, side, resolved: false });
}

function advance(actor: TrialFighter) {
  const { action } = actor;
  const clock = { ...actor, motionTick: actor.motionTick + 1, transitionAge: actor.transitionAge + 1 };
  if (!action) return clock;
  if (action.age + 1 < action.duration) return { ...clock, action: { ...action, age: action.age + 1 } };
  return setAction({ ...clock, action: { ...action, age: action.duration } }, null);
}

function approach(actor: TrialFighter, opponent: TrialFighter, forward: number, side: number, speed: number, immediate = false) {
  const angle = actor.action?.yaw ?? actor.yaw;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const response = immediate ? 1 : .33;
  const vx = actor.vx + ((forward * sin + side * cos) * speed - actor.vx) * response;
  const vz = actor.vz + ((forward * cos - side * sin) * speed - actor.vz) * response;
  const x = clamp(actor.x + vx, -3.9, 3.9), z = clamp(actor.z + vz, -2.7, 5.3);
  if (Math.hypot(x - opponent.x, z - opponent.z) < minimumSeparation && Math.hypot(x - opponent.x, z - opponent.z) < distance(actor, opponent)) {
    return { ...actor, vx: 0, vz: 0 };
  }
  const dx = x - actor.x, dz = z - actor.z;
  return { ...actor, x, z, vx: dx, vz: dz, phase: actor.phase + Math.hypot(dx, dz) };
}

function actionMovement(actor: TrialFighter, opponent: TrialFighter, role: TrialRole) {
  const action = actor.action!;
  if (action.id.startsWith('dodge-')) {
    const speed = (role === 'dad' ? .158 : .13) * Math.sin(Math.PI * (action.age + 1) / (action.duration + 1));
    return approach(actor, opponent, action.side ? 0 : -1, action.side, speed, true);
  }
  if (action.id === 'flinch' || action.id === 'guard-block-recoil') {
    return approach(actor, opponent, -1, 0, .032 * Math.max(0, 1 - action.age / 8), true);
  }
  if (action.contact !== undefined && action.age > 0 && action.age <= action.contact - 2) {
    const surge = Math.sin(action.age / (action.contact - 1) * Math.PI);
    const speed = action.id === 'sword-running-cut' ? .166 : action.id === 'sword-heavy-overhead' ? .005
      : role === 'dad' ? .012 : action.id === 'sword-riposte' ? .056 : .037;
    return approach(actor, opponent, 1, 0, speed * surge, true);
  }
  return approach(actor, opponent, 0, 0, 0, true);
}

function aim(actor: TrialFighter, opponent: TrialFighter) {
  if (actor.action && !actor.action.id.startsWith('dodge-')) return actor;
  return { ...actor, yaw: facing(actor, opponent) };
}

function updatePlayer(world: TrialState, input: TrialInput): TrialState {
  const { dad } = world;
  let { attackBuffer, dodgeBuffer, riposteTicks } = world;
  let player = aim(world.player, dad);
  const active = player.action;
  const guardHeld = !!input.guard && (!active || active.id === 'guard-block-recoil');
  player = { ...player, guard: clamp(player.guard + (guardHeld ? .30 : -.25), 0, 1),
    guardTicks: guardHeld ? player.guardTicks + 1 : 0 };
  const canRiposte = riposteTicks > 0 && (!active || (active.id === 'guard-parry' && active.age >= 6));
  const chain = active?.id === 'sword-slash-out' && active.result === 'hit' && active.age >= 15;
  const forward = clamp(input.forward ?? 0, -1, 1), strafe = clamp(input.strafe ?? 0, -1, 1);
  if (dodgeBuffer && !active) {
    const side = Math.sign(strafe);
    const dodge = side < 0 ? 'dodge-left' : side > 0 ? 'dodge-right' : 'dodge-backstep';
    player = start({ ...player, guard: 0, guardTicks: 0 }, dodge, 20, undefined, side);
    dodgeBuffer = 0;
  } else if (attackBuffer && (canRiposte || chain || !active && !input.guard)) {
    player = aim(player, dad);
    if (canRiposte) {
      player = start(player, 'sword-riposte', 22, 8);
      riposteTicks = 0;
    } else if (chain) player = start(player, 'sword-slash-return', 24, 9);
    else player = start(player, 'sword-slash-out', 24, 10);
    attackBuffer = 0;
  }
  const norm = Math.max(1, Math.hypot(forward, strafe));
  player = player.action ? actionMovement(player, dad, 'player')
    : approach(player, dad, forward / norm, strafe / norm, input.guard ? .030 : .052);
  return { ...world, player, attackBuffer, dodgeBuffer, riposteTicks };
}

function updateDad(world: TrialState): TrialState {
  const { player, dadAttacks } = world;
  let dad = aim(world.dad, player);
  if (world.dadReset && (!dad.action || dad.action.id === 'flinch' && dad.action.age >= 8)) {
    dad = start({ ...dad, yaw: facing(dad, player) }, 'dodge-backstep', 22);
    return { ...world, dad: actionMovement(dad, player, 'dad'), dadWait: 14, dadReset: false };
  }
  if (dad.action) return { ...world, dad: actionMovement(dad, player, 'dad') };
  const gap = distance(dad, player);
  // Give the missed blade its recovery before Dad steps through the opening.
  if (player.action?.result === 'whiff' && gap >= 2.9 && gap <= 4.25) {
    return { ...world, dad: start({ ...dad, vx: 0, vz: 0 }, 'sword-running-cut', 44, 18), dadWait: 20 };
  }
  if (world.dadWait > 0) {
    const retreat = gap < 2.65 && world.dadWait > 10 && world.dadWait < 24;
    const sidestep = gap > 2.4 && gap < 3.3 && world.dadWait > 7 && world.dadWait <= 16;
    dad = approach(dad, player, retreat ? -1 : 0, sidestep ? (dadAttacks % 2 ? -1 : 1) : 0, .037);
    return { ...world, dad, dadWait: world.dadWait - 1 };
  }
  if (gap > 2.53) return { ...world, dad: approach(dad, player, 1, 0, .058) };
  const heavy = dadAttacks % 2 === 0;
  dad = start({ ...dad, vx: 0, vz: 0 }, heavy ? 'sword-heavy-overhead' : 'sword-slash-out', heavy ? 68 : 48, heavy ? 36 : 23);
  return { ...world, dad, dadAttacks: dadAttacks + 1, dadWait: heavy ? 24 : 20 };
}

function resolved(attacker: TrialFighter, kind: TrialEventKind) {
  return { ...attacker, action: { ...attacker.action!, resolved: true, result: kind } };
}

function contact(world: TrialState, role: TrialRole): TrialState {
  const defenderRole = role === 'player' ? 'dad' : 'player';
  const attacker = world[role], defender = world[defenderRole];
  const swing = attacker.action;
  if (!swing || swing.contact === undefined || swing.resolved) return world;
  const lead = swing.id === 'sword-running-cut' ? 4 : 2;
  if (swing.age < swing.contact - lead) return world;
  const final = swing.age >= swing.contact + 2;
  const guarding = defenderRole === 'player' && defender.guard >= .8 && defender.guardTicks >= 3 && !defender.action;
  const timedGuard = guarding && defender.guardTicks <= 9;
  const result = trialContact(trialActor(attacker, role), trialActor(defender, defenderRole), guarding);
  const dodge = defender.action?.id.startsWith('dodge-') && defender.action.age >= 3 && defender.action.age <= 14;
  if (!result && !final) return world;
  const kind: TrialEventKind = dodge ? 'evade' : !result ? 'whiff' : result.kind === 'block' && timedGuard ? 'parry' : result.kind;
  const at: Vec3 = result?.at ?? [defender.x, 1.12, defender.z];
  const next = { ...world, [role]: resolved(attacker, kind), event: { tick: world.tick, kind, actor: role, at } };
  if (kind === 'evade') return { ...next, riposteTicks: defenderRole === 'player' ? 28 : world.riposteTicks };
  if (kind === 'whiff') return next;
  if (kind === 'parry') return { ...next, dad: start(next.dad, 'flinch', 28), player: start(next.player, 'guard-parry', 16),
    riposteTicks: 34, hitstop: 5 };
  if (kind === 'block') return { ...next, player: start(next.player, 'guard-block-recoil', 15), hitstop: 3 };
  const health = defender.health - (swing.id === 'sword-riposte' ? 2 : 1);
  const outcome = health <= 0 ? role === 'player' ? 'won' : 'lost' : 'active';
  // Interrupt the actual action on the same step as the new flinch pose.
  return { ...next, [defenderRole]: start({ ...defender, health: Math.max(0, health) }, 'flinch', 18),
    dadReset: world.dadReset || role === 'player' && (swing.id === 'sword-slash-return' || swing.id === 'sword-riposte'),
    hitstop: swing.id === 'sword-riposte' || swing.id === 'sword-heavy-overhead' ? 5 : 4, outcome };
}

export function stepTrial(previous: TrialState, input: TrialInput = {}, { impactPause = true } = {}): TrialState {
  const tick = previous.tick + 1;
  const attackBuffer = input.attack ? bufferTicks : previous.attackBuffer;
  const dodgeBuffer = input.dodge ? bufferTicks : previous.dodgeBuffer;
  if (impactPause && previous.hitstop) return { ...previous, tick, attackBuffer, dodgeBuffer, hitstop: previous.hitstop - 1 };
  const player = advance(previous.player), dad = advance(previous.dad);
  const world = { ...previous, tick, player, dad, attackBuffer, dodgeBuffer, hitstop: 0, riposteTicks: Math.max(0, previous.riposteTicks - 1) };
  if (world.outcome !== 'active') return world;
  const moved = updateDad(updatePlayer(world, input));
  const playerFirst = contact(moved, 'player');
  const resolved = playerFirst.outcome === 'active' && !playerFirst.hitstop ? contact(playerFirst, 'dad') : playerFirst;
  return { ...resolved, hitstop: impactPause ? resolved.hitstop : 0,
    attackBuffer: Math.max(0, resolved.attackBuffer - 1), dodgeBuffer: Math.max(0, resolved.dodgeBuffer - 1) };
}
