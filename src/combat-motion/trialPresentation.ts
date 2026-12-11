import { mix, offset } from '../vfx/art';
import type { Primitive } from '../vfx/model';
import { strikeFeedback } from './combatEffects';
import { sockets } from './contacts';
import { trialActor, trialStage } from './trialPose';
import type { TrialFighter, TrialRole, TrialState } from './trialSim';

function swordTrail(fighter: TrialFighter, role: TrialRole, reduced: boolean): Primitive[] {
  const { action } = fighter;
  if (action?.contact === undefined || action.age < action.contact - 4 || action.age > action.contact + 7) return [];
  const samples = reduced ? 2 : 4;
  const previous = Array.from({ length: samples }, (_, index) => sockets(trialActor({ ...fighter,
    action: { ...action, age: Math.max(0, action.age - index * 1.4) } }, role))!);
  const alpha = (1 - Math.max(0, action.age - action.contact) / 8) * (reduced ? .46 : .76);
  const color = role === 'player' ? 0xffe5b1 : 0xffad70;
  return previous.slice(1).flatMap((older, index) => {
    const live = previous[index];
    return [{ phase: 'travel', color, alpha: alpha * (1 - index * .2), width: .041, points: [live.tip, older.tip] },
      { phase: 'travel', color, alpha: alpha * .18, fill: true, points: [live.tip, older.tip, mix(older.hilt, older.tip, .52), mix(live.hilt, live.tip, .52)] }];
  });
}

function warning(world: TrialState): Primitive[] {
  const { dad } = world;
  const action = dad.action;
  if (action?.contact === undefined || action.age >= action.contact || action.resolved) return [];
  const reach = action.id === 'sword-heavy-overhead' ? 2.55 : 2.75;
  const spread = action.id === 'sword-heavy-overhead' ? .34 : .68;
  const floor = [dad.x, .032, dad.z] as const;
  const edge = Array.from({ length: 9 }, (_, index) => {
    const direction = action.yaw + (index - 4) * spread / 4;
    return offset(floor, Math.sin(direction) * reach, 0, Math.cos(direction) * reach);
  });
  const progress = action.age / action.contact;
  return [{ phase: 'tell', layer: 'ground', color: 0xb45435, alpha: .17 + .15 * progress, fill: true, points: [floor, ...edge] },
    { phase: 'tell', layer: 'ground', color: 0xffba77, alpha: .42 + .49 * progress, width: .034, points: edge }];
}

export function liveTrialStage(world: TrialState, effects: boolean, reduced: boolean) {
  const stage = trialStage([trialActor(world.player, 'player'), trialActor(world.dad, 'dad')]);
  if (!effects) return stage;
  const { event } = world;
  const impact = event && (event.kind === 'block' || event.kind === 'parry' || event.kind === 'hit')
    ? strikeFeedback({ frame: event.tick, outcome: event.kind, at: event.at }, world.tick, reduced) : [];
  return { ...stage, reducedEffects: reduced,
    vfx: [...warning(world), ...swordTrail(world.player, 'player', reduced), ...swordTrail(world.dad, 'dad', reduced), ...impact] };
}

export function trialNotice(world: TrialState) {
  const { event, player, dad } = world;
  if (world.outcome === 'won') return { text: 'Round won. Dad calls a break.', tone: 'success' };
  if (world.outcome === 'lost') return { text: 'Dad wins the round. Try another exchange.', tone: 'danger' };
  if (world.riposteTicks > 0) return { text: `${event?.kind === 'parry' ? 'Parried' : event?.kind === 'evade' ? 'Dodged' : 'Opening'} · attack to riposte`, tone: 'success' };
  if (event && world.tick - event.tick < 28) {
    switch (event.kind) {
      case 'hit': return event.actor === 'player' ? { text: 'Clean hit', tone: 'success' } : { text: 'Dad landed his cut', tone: 'danger' };
      case 'block': return { text: 'Blocked', tone: 'success' };
      case 'parry': return { text: 'Parried', tone: 'success' };
      case 'evade': return event.actor === 'dad' ? { text: 'Dodged', tone: 'success' } : { text: 'Dad slipped the cut', tone: '' };
      case 'whiff': return { text: event.actor === 'player' ? 'Your cut missed' : 'Dad’s cut missed', tone: '' };
    }
  }
  const attack = dad.action;
  if (attack?.contact !== undefined && attack.age < attack.contact && !attack.resolved) {
    const tell = attack.id === 'sword-heavy-overhead' ? 'overhead' : attack.id === 'sword-running-cut' ? 'step-in cut' : 'quick sweep';
    return { text: `Dad · ${tell}`, tone: 'danger' };
  }
  if (player.guard >= .8) return { text: 'Guard raised', tone: '' };
  return { text: '', tone: '' };
}
