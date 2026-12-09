import { marshDistance, marshFits, marshIntakeNames, marshLayout, marshMove, marshSign, marshWeightNames,
  type MarshActor, type MarshIntake, type MarshWeight } from './marshLayout';
import type { MarshShell, MarshState } from './marshState';

const speeds: Record<MarshWeight, number> = { cork: 4.4, clay: 3.45, stone: 2.8 };

export function marshSetSluice(state: MarshState, side: MarshIntake) {
  return { ...state, sluice: side, notice: state.shell?.side
    ? `The sluice now points to the ${marshIntakeNames[side]}. The clacker already passed the fork.`
    : `The sluice is feeding the ${marshIntakeNames[side]}.` };
}

export function marshFloat(state: MarshState, actor: MarshActor): MarshState {
  const weight = state.held[actor.id];
  if (state.shell) return { ...state, notice: 'Watch the clacker and let the heron finish before trying again.' };
  if (!weight || !state.sluice) return { ...state,
    notice: !weight ? 'Pick a clacker from the three launch racks.' : 'Set a sluice before launching the clacker.' };
  const { [actor.id]: _carried, ...held } = state.held;
  const shell: MarshShell = { ...marshLayout.launchWater, vx: 0, vz: -1.15, weight, side: null, status: 'drifting' };
  return { ...state, held, shell, attempts: state.attempts + 1,
    notice: `The ${marshWeightNames[weight]} is drifting toward the fork.` };
}

function moveShell(state: MarshState, shell: MarshShell): MarshState {
  const side = shell.side ?? state.sluice;
  if (!side) return state;
  const sign = marshSign(side);
  const wantedX = Math.max(0, Math.min(11.55, (10.6 - shell.z) * 1.54));
  const approach = Math.max(0, Math.min(1, (-shell.z - 5) / 3.8));
  const aimX = sign * (wantedX * (1 - approach) + 8 * approach);
  const fits = marshFits(shell.weight, side);
  const speed = speeds[shell.weight] * (side === 'stone' ? 1.08 : .95);
  const vx = shell.vx + ((aimX - shell.x) * 2.9 - shell.vx) * .12;
  const vz = shell.vz + (-speed - shell.vz) * .09;
  const next = { ...shell, vx, vz, x: shell.x + vx / 60, z: shell.z + vz / 60,
    side: shell.z < 7.8 ? side : shell.side };
  if (!fits && shell.weight === 'stone' && next.z < 4.85) {
    return { ...state, shell: { ...next, status: 'snagged', vx: 0, vz: 0 }, retryAt: state.tick + 132,
      notice: 'The stone clacker lodged on the shallow reed sill. The crew will return it to the rack.' };
  }
  const bed = marshLayout.beds[side], arrived = fits && next.z <= bed.z + .12;
  const overshot = !fits && next.z <= bed.z - 2.85;
  if (!arrived && !overshot) return { ...state, shell: next };
  const target = { x: next.x, y: next.y, z: next.z };
  return { ...state, shell: { ...next, status: 'arrived', vx: 0, vz: 0 },
    heron: { ...state.heron, mode: 'stalking', target, until: state.tick + 210 },
    notice: overshot ? 'The stone-side race carried the cork past the roots. Watch where the heron aims.'
      : 'The clacker reached the roots. Watch the pale heron lower its head and stand clear.' };
}

function recoil(state: MarshState, actors: readonly MarshActor[]) {
  const target = state.heron.target;
  if (!target) return state;
  const hits: string[] = [], impulses: Record<string, { x: number; z: number }> = {};
  for (const actor of actors) {
    const distance = marshDistance(actor, target);
    if (distance > 5.15 || Math.abs(actor.y - target.y) > 1.5) continue;
    const dx = actor.x - target.x, dz = actor.z - target.z, push = 1.65 / Math.max(.5, distance);
    hits.push(actor.id);
    impulses[actor.id] = { x: distance > .01 ? dx * push : 1.65, z: dz * push };
  }
  return { ...state, hits, impulses };
}

function advanceHeron(state: MarshState, actors: readonly MarshActor[]): MarshState {
  const { heron, shell, tick } = state, { target, mode } = heron;
  if (mode === 'stalking' && target) {
    const step = { ...target, x: target.x * .77, z: target.z - .78 };
    const next = marshMove(heron, step, .087);
    if (marshDistance(next, step) > .16 && tick < heron.until) return { ...state, heron: next };
    return { ...state, heron: { ...next, yaw: Math.atan2(target.x - next.x, target.z - next.z),
      mode: 'telltale', until: tick + 79 },
      notice: 'The heron has sighted the clacker. Keep clear of the widening strike ring.' };
  }
  if (mode === 'telltale' && tick >= heron.until) {
    return recoil({ ...state, heron: { ...heron, mode: 'striking', until: tick + 30 },
      notice: 'The Root Heron strikes the water.' }, actors);
  }
  if (mode === 'striking' && target) {
    const next = marshMove(heron, target, .15);
    if (tick < heron.until) return { ...state, heron: next };
    const side = shell?.side;
    if (side && marshDistance(target, marshLayout.beds[side]) <= 1.64) {
      return { ...state, solved: 1, intake: side, phase: 'crossing', shell: null,
        heron: { ...next, mode: 'recovering', target: null, until: tick + 145 },
        notice: 'The Root Heron pulled up the intake roots. The current is through. Board the seed raft.' };
    }
    return { ...state, heron: { ...next, mode: 'recovering', target: null, until: tick + 150 },
      notice: 'The strike missed the intake roots. Wait for the heron to settle, then float another clacker.' };
  }
  return state;
}

export function marshAdvanceIntake(state: MarshState, actors: readonly MarshActor[]): MarshState {
  const { shell, heron, tick } = state;
  if (shell?.status === 'drifting') return moveShell(state, shell);
  if (shell?.status === 'snagged' && tick >= state.retryAt) return { ...state, shell: null,
    notice: 'The crew cleared the sill. Put cork in the reed-side flow or stone in the stone-side race.' };
  if (heron.mode === 'recovering') {
    const moved = marshMove(heron, marshLayout.heronHome, .065);
    return tick < heron.until ? { ...state, heron: moved } : { ...state, shell: null,
      heron: { ...moved, mode: 'perched', until: 0 }, notice: 'The heron settled. Set the sluice and try again.' };
  }
  return advanceHeron(state, actors);
}
