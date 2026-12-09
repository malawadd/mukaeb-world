import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { LanternCargo, LanternCheckpoint, LanternResult } from '../quest/lanternCheckpoint';
import type { SpringScenery } from '../rendererTypes';
import { createGlassback, glassbackGuide, retryGlassback, stepGlassback, type GlassbackOptions, type GlassbackState } from './glassback';
import { createLanternRail, lanternRailCart, lanternRailDismount, lanternRailGuide, lanternRailIntegrityMax, lanternRailSeat, stepLanternRail,
  type LanternRailActor, type LanternRailState } from './lanternRail';
import { vaultSpawn, walkVault } from './movement';

export type LanternRoom = 'yard' | 'gallery' | 'matron';
export type LanternState = {
  room: LanternRoom; tick: number; epoch: number; dry: boolean; player: Player; attempts: number; cleared: boolean;
  stock: GlassbackOptions['orchard']; rail: LanternRailState; matron: GlassbackState | null; checkpoint?: LanternCheckpoint;
};

type LanternGuide = { objective: string; detail: string; notice: string; warning: boolean; prompt: string | null; attack?: string; tool?: string };
export const lanternRoomNames: Record<LanternRoom, string> = { yard: 'Dispatch Yard', gallery: 'Bluebell Gallery', matron: 'Glassback Hollow' };

const condition = (integrity: number) => Math.round(100 * integrity / lanternRailIntegrityMax);
const railScars = (cargo: LanternCargo) => ({ ...cargo, integrity: Math.max(1, Math.round(cargo.integrity * lanternRailIntegrityMax / 100)) });

function matronFor(stock: GlassbackOptions['orchard'], cargo: LanternResult, cleared: 0 | 1 | 2 | 3) {
  return createGlassback({ orchard: stock, load: cargo.shipment, gallery: cargo.gallery === 'quiet' ? 'quiet' : 'rough',
    integrity: cargo.integrity, sealSlot: cargo.sealSlot, strap: cargo.strap }, cleared);
}

export function createLantern(dry: boolean, stock: GlassbackOptions['orchard'], checkpoint?: LanternCheckpoint): LanternState {
  dry = checkpoint?.dry ?? dry;
  const room = checkpoint?.room ?? 'yard';
  const rail = createLanternRail(dry, checkpoint ? railScars(checkpoint.cargo) : undefined);
  const matron = checkpoint?.room === 'matron' ? matronFor(stock, checkpoint.cargo, checkpoint.cleared) : null;
  return { room, tick: 0, epoch: 0, dry, player: vaultSpawn(13), attempts: 0, cleared: matron?.phase === 'clear', stock, rail, matron, checkpoint };
}

function lanternActor(player: Player, input?: RoamInput): LanternRailActor & { yaw: number; run: boolean } {
  return { ...player, id: 'guest', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast,
    drive: player.ride === 'driver' ? -(input?.z ?? 0) : 0, run: !!input?.run && player.gait === 'run' };
}

export function lanternGuide(world: LanternState): LanternGuide {
  if (world.cleared) return { objective: 'Take the tram receipt to Hadi at Freight Market.', detail: 'The Matron is in her den and the line is clear.',
    notice: '', warning: false, prompt: 'Return to West Spring' };
  if (world.player.health <= 0) return { objective: 'The crew brought you back to the apron.', detail: 'The cleared sidings and freight condition carry over.',
    notice: '', warning: true, prompt: 'Retry at the apron' };
  const actor = lanternActor(world.player);
  if (world.matron) return glassbackGuide(world.matron, actor);
  const guide = lanternRailGuide(world.rail, actor);
  return { ...guide, attack: guide.strike };
}

export function lanternCondition(world: LanternState) {
  return Math.max(0, Math.min(100, Math.round(world.matron?.tram.integrity ?? condition(world.rail.cargo.integrity))));
}

function dismount(rail: LanternRailState, scene: SpringScenery) {
  const side = lanternRailDismount(rail);
  if (!scene.blocked(side, .39, 2.66)) return side;
  const other = lanternRailDismount(rail, -1);
  return scene.blocked(other, .39, 2.66) ? vaultSpawn(13) : other;
}

function railStep(world: LanternState, actor: ReturnType<typeof lanternActor>, scene: SpringScenery) {
  const rail = stepLanternRail(world.rail, [actor], world.tick);
  if (world.room !== rail.room) {
    const player = vaultSpawn(13), epoch = world.epoch + 1;
    if (rail.room === 'gallery' && rail.prior) {
      return { ...world, player, epoch, rail, room: 'gallery' as const,
        checkpoint: { room: 'gallery' as const, dry: world.dry, cargo: { ...rail.prior, integrity: condition(rail.prior.integrity) } } };
    }
    if (rail.room === 'complete' && rail.result) {
      const cargo = { ...rail.result, integrity: condition(rail.result.integrity) };
      return { ...world, player, epoch, rail, room: 'matron' as const, matron: matronFor(world.stock, cargo, 0),
        checkpoint: { room: 'matron' as const, dry: world.dry, cargo, cleared: 0 as const } };
    }
  }
  const aboard = rail.tram.rider === actor.id;
  const player = aboard ? { ...world.player, ...lanternRailSeat(rail), ride: 'driver' as const, speed: Math.abs(rail.tram.speed), gait: 'idle' as const }
    : world.player.ride === 'driver' ? { ...world.player, ...dismount(rail, scene), ride: 'foot' as const, speed: 0, gait: 'idle' as const } : world.player;
  return { ...world, player, rail };
}

function railWalk(player: Player, input: RoamInput, scene: SpringScenery, rail: LanternRailState) {
  if (player.ride === 'driver') return player;
  const tram = lanternRailCart(rail);
  return walkVault(player, input, { ...scene, blocked(at, radius, height) {
    const dx = at.x - tram.x, dz = at.z - tram.z, across = dx * Math.cos(tram.yaw) - dz * Math.sin(tram.yaw);
    const along = dx * Math.sin(tram.yaw) + dz * Math.cos(tram.yaw);
    return (Math.abs(across) < .69 + radius && Math.abs(along) < 1.19 + radius) || scene.blocked(at, radius, height);
  } });
}

export function stepLantern(previous: LanternState, input: RoamInput, scene: SpringScenery): LanternState {
  if (previous.cleared) {
    if (!previous.matron || previous.matron.tram.z <= -11.99) return previous;
    const tick = previous.tick + 1;
    return { ...previous, tick, matron: stepGlassback(previous.matron, [], tick) };
  }
  if (previous.player.health <= 0) {
    return previous.matron && input.interact ? { ...previous, matron: retryGlassback(previous.matron),
      attempts: previous.attempts + 1, player: vaultSpawn(13), epoch: previous.epoch + 1 } : previous;
  }
  const tick = previous.tick + 1;
  let player = previous.matron ? walkVault(previous.player, input, scene) : railWalk(previous.player, input, scene, previous.rail);
  const strike = input.attack && (player.swingTick === null || tick - player.swingTick >= 21);
  if (strike && previous.matron) player = { ...player, swingTick: tick };
  const actor = lanternActor(player, { ...input, attack: strike });
  const world = { ...previous, tick, player };
  if (!previous.matron) return railStep(world, actor, scene);
  const matron = stepGlassback(previous.matron, [actor], tick);
  if (matron.hits.includes(actor.id) && (player.hitTick === null || tick - player.hitTick >= 39)) {
    player = { ...player, hitTick: tick, health: Math.max(0, player.health - 1) };
  }
  const saved = previous.checkpoint;
  const checkpoint = saved?.room === 'matron' && matron.cleared > saved.cleared
    ? { ...saved, cargo: { ...saved.cargo, integrity: lanternCondition({ ...world, matron }) }, cleared: matron.cleared } : saved;
  return { ...world, player, matron, checkpoint, cleared: matron.phase === 'clear' };
}
