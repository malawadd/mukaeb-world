import { WORLD_STEP } from '../../playground/world';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS, BASIN_SWORD, MAX_HEALTH } from '../../free-roam/sim/attackTiming';
import { clearYardSight, direction, distance, inFront, moveActor } from './layout';
import { cue } from './events';
import type { Position } from '../../free-roam/sim/types';
import type { TutorialActor, TutorialInput, TutorialState, TutorialSwing } from './types';

export { MAX_HEALTH };
export const FATHER_HEALTH = 3;
export const GUARD_READY_TICKS = 8;
export const REACTION_TICKS = 24;
const immunityTicks = 47;
const fatherReach = 1.72;
const swordHalfAngle = Math.acos(BASIN_SWORD.forwardDot);

export function createCombat(tick: number): TutorialState['combat'] {
  return {
    playerSwing: null, fatherSwing: null, nextFatherAttack: tick + 65, guardSince: null, blockedTick: null,
  };
}

function swing(tick: number, yaw: number, contact: number, recovery: number): TutorialSwing {
  return { startedTick: tick, contactTick: tick + contact, endTick: tick + contact + recovery, yaw };
}

function swingConnects(actor: TutorialActor, action: TutorialSwing, target: Position, range: number) {
  return distance(actor, target) <= range && inFront({ ...actor, yaw: action.yaw }, target, swordHalfAngle)
    && clearYardSight(actor, target);
}

function playerContact(world: TutorialState): TutorialState {
  const { player, father, targets, combat, stage, tick } = world;
  const action = combat.playerSwing;
  if (!action || action.contactTick !== tick) return world;
  const spar = stage === 'spar' || stage === 'practice';
  const target = spar ? father : targets.dummy;
  if (distance(player, target) > BASIN_SWORD.reach) return { ...world, feedback: 'Step closer, then swing again.' };
  if (!inFront({ ...player, yaw: action.yaw }, target, swordHalfAngle)) return { ...world, feedback: 'Face your target, then swing.' };
  if (!clearYardSight(player, target)) return { ...world, feedback: 'Move around the obstacle to reach your target.' };
  if (!spar) {
    const dummy = { ...targets.dummy, hitTick: tick };
    return cue({ ...world, progress: world.progress + 1, feedback: 'Clean hit.', targets: { ...targets, dummy } }, 'sword-hit', dummy);
  }
  const progress = Math.min(FATHER_HEALTH, world.progress + 1);
  const health = Math.max(world.blocks ? 0 : 1, FATHER_HEALTH - progress);
  const feedback = progress === FATHER_HEALTH && !world.blocks ? 'Now block one of Dad’s swings.' : 'Clean hit.';
  return cue({ ...world, progress, feedback,
    father: { ...father, health, hitTick: tick, hitYaw: direction(father, player) },
  }, 'sword-hit', father);
}

function fatherContact(world: TutorialState): TutorialState {
  const { player, father, combat, tick } = world;
  const action = combat.fatherSwing;
  if (!action || action.contactTick !== tick || !father.health) return world;
  if (!swingConnects(father, action, player, fatherReach)) return { ...world, feedback: 'Dad’s swing missed.' };
  const guardReady = combat.guardSince !== null && tick - combat.guardSince >= GUARD_READY_TICKS;
  if (guardReady && inFront(player, father, Math.PI / 3)) {
    const blocks = world.blocks + 1;
    const health = world.progress === FATHER_HEALTH ? 0 : father.health;
    return cue({ ...world, blocks, feedback: 'Blocked.', father: { ...father, health },
      combat: { ...combat, blockedTick: tick } }, 'shield-block');
  }
  if (player.hitTick !== null && tick - player.hitTick < immunityTicks) return world;
  const health = Math.max(0, player.health - 1);
  const defeated = !health;
  const feedback = defeated ? 'Dad calls a break. Try this drill again.' : 'Hit. Face Dad and raise your guard before contact.';
  return cue({ ...world, defeated, feedback,
    player: { ...player, health, hitTick: tick, hitYaw: direction(player, father), moving: false, running: false },
    combat: { ...combat, playerSwing: null, guardSince: null },
  }, 'player-hit');
}

function tickFather(world: TutorialState): TutorialState {
  const { tick, father, player, combat, stage } = world;
  if (combat.fatherSwing || stage === 'strike' || !father.health) {
    return father.moving ? { ...world, father: { ...father, moving: false } } : world;
  }
  if (father.hitTick !== null && tick - father.hitTick < REACTION_TICKS) {
    return { ...world, father: { ...father, moving: false } };
  }
  const yaw = direction(father, player);
  const gap = distance(father, player);
  if (tick >= combat.nextFatherAttack && gap <= fatherReach && clearYardSight(father, player)) {
    const attack = swing(tick, yaw, stage === 'guard' ? 54 : 36, 34);
    const feedback = stage === 'guard' ? 'Dad is winding up. Hold Guard now.' : world.feedback;
    return cue({ ...world, feedback, father: { ...father, yaw, moving: false },
      combat: { ...combat, fatherSwing: attack, nextFatherAttack: attack.endTick + 44 } }, 'father-tell', father);
  }
  if (stage !== 'guard' && gap > fatherReach - .08) {
    const amount = 1.34 * WORLD_STEP;
    const moving = moveActor(world, 'father', Math.sin(yaw) * amount, Math.cos(yaw) * amount);
    return { ...world, father: { ...moving, yaw } };
  }
  return { ...world, father: { ...father, yaw, moving: false } };
}

export function stepSword(world: TutorialState, input: TutorialInput): TutorialState {
  const { tick, stage, combat, player } = world;
  const staggered = player.hitTick !== null && tick - player.hitTick < REACTION_TICKS;
  const done = (action: TutorialSwing | null) => action && tick < action.endTick ? action : null;
  let playerSwing = done(combat.playerSwing);
  const fatherSwing = done(combat.fatherSwing);
  const guarding = !!input.guard && stage !== 'strike' && !playerSwing && !staggered;
  const guardSince = guarding ? combat.guardSince ?? tick : null;
  const canAttack = !!input.attack && stage !== 'guard' && !guarding && !playerSwing && !staggered;
  if (canAttack) playerSwing = swing(tick, player.yaw, ATTACK_CONTACT_TICK, ATTACK_TICKS - ATTACK_CONTACT_TICK);
  let next: TutorialState = { ...world, combat: { ...combat, playerSwing, fatherSwing, guardSince } };
  if (canAttack) next = cue(next, 'sword-swing');
  // The two contact resolutions have a fixed order shared by each renderer.
  next = fatherContact(playerContact(next));
  return next.defeated ? next : tickFather(next);
}
