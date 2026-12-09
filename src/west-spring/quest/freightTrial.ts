import type { Player, Point, RoamInput } from '../../free-roam/sim/types';
import { outsideSpring, springBlocked } from '../scenery';
import { springHeightAt } from '../terrain';

export type FreightTrial = { load: 'water' | 'fruit'; gate: number };

const deck = { x: 2.7, z: 105 };
const wide = [{ x: 9.6, z: 106.9 }, { x: 12.8, z: 112.5 }, { x: 1.8, z: 117.9 }];
const tight = [{ x: 1.3, z: 108.6 }, { x: -1.05, z: 110.9 }, { x: .8, z: 115.5 }];

export function freightMarks(load: FreightTrial['load']): readonly Point[] { return load === 'water' ? wide : tight; }

export function startFreight(player: Player, load: FreightTrial['load']) {
  const first = freightMarks(load)[0];
  return { freightTrial: { load, gate: 0 }, player: { ...player, ...deck, y: springHeightAt(deck.x, deck.z),
    yaw: Math.atan2(first.x - deck.x, first.z - deck.z), speed: 0, gait: 'idle' as const, ride: 'driver' as const } };
}

export function stepFreight(trial: FreightTrial, player: Player, input: RoamInput) {
  if (input.interact) return { freightTrial: null, player: { ...player, ride: 'foot' as const, speed: 0, gait: 'idle' as const },
    notice: 'Cart parked. Restart from the inspection gate when ready.', passed: false };

  const moving = Math.hypot(input.x, input.z) > .02;
  const desired = moving ? Math.atan2(input.x, input.z) : player.yaw;
  const delta = Math.atan2(Math.sin(desired - player.yaw), Math.cos(desired - player.yaw));
  const turn = trial.load === 'water' ? .039 : .056;
  const yaw = player.yaw + Math.max(-turn, Math.min(turn, delta));
  const pace = moving ? input.run ? 5.35 : trial.load === 'water' ? 3.62 : 4.03 : 0;
  const speed = player.speed + Math.max(-.18, Math.min(.09, (pace - player.speed) * .45));
  const x = player.x + Math.sin(yaw) * speed / 60, z = player.z + Math.cos(yaw) * speed / 60;
  const y = springHeightAt(x, z);
  const at = { x, y, z };
  const front = { x: x + Math.sin(yaw) * 1.28, z: z + Math.cos(yaw) * 1.28 };
  const blocked = outsideSpring(x, z, 1.06) || springBlocked(at, .58, 2.66)
    || springBlocked({ ...front, y: springHeightAt(front.x, front.z) }, 1.13, 1.63) || Math.abs(y - player.y) > .14;
  const next = { ...player, ...(blocked ? player : at), yaw, speed: blocked ? 0 : speed,
    gait: !blocked && speed > .29 ? 'walk' as const : 'idle' as const };
  const gate = freightMarks(trial.load)[trial.gate];
  const inside = Math.hypot(gate.x - next.x, gate.z - next.z) <= 1.55;
  if (!inside) return { freightTrial: trial, player: next, passed: false, notice: blocked ? 'The cart needs more room. Back off and turn into the lane.' : null };
  if (next.speed > 4.45) return { freightTrial: trial, player: next, passed: false, notice: 'The examiner saw the straps lift. Slow down inside the marker.' };
  const nextGate = trial.gate + 1;
  return nextGate === 3 ? { freightTrial: null, player: { ...next, ride: 'foot' as const, speed: 0, gait: 'idle' as const },
    passed: true, notice: 'All three checks passed. The cart is parked. Take the clearance to Ghazal.' }
    : { freightTrial: { ...trial, gate: nextGate }, player: next, passed: false, notice: `Wheel check ${nextGate} of 3. Steer to the next post.` };
}
