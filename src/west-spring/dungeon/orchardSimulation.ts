import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { OrchardCheckpoint } from '../quest/orchardCheckpoint';
import type { SpringScenery } from '../rendererTypes';
import { bellrootGuide, createBellroot, retryBellroot, stepBellroot, type BellrootOptions, type BellrootState } from './bellroot';
import { vaultSpawn, walkVault } from './movement';
import { createOrchardRooms, orchardRoomsGuide, stepOrchardRooms } from './orchardRooms';
import { orchardFooting, orchardRoomSpawn, type OrchardActor, type OrchardRoomGuide } from './orchardRoomsLayout';

export type OrchardRoomId = 'span' | 'graft' | 'engine';
export type OrchardSupplies = Pick<BellrootOptions, 'water' | 'kiln'>;
export type OrchardState = {
  room: OrchardRoomId; tick: number; epoch: number; player: Player; cleared: boolean; attempts: number; dry: boolean;
  rooms: ReturnType<typeof createOrchardRooms>; engine: BellrootState | null; supply: OrchardSupplies; checkpoint?: OrchardCheckpoint;
};

export const orchardRoomNames: Record<OrchardRoomId, string> = { span: 'Root Span', graft: 'Motherstock Bed', engine: 'Bellroot Engine' };

function arrival(room: OrchardRoomId): Player {
  const { x, z } = orchardRoomSpawn;
  return { ...vaultSpawn(z), x, y: orchardFooting(room, x, z) };
}

function engineFor(supply: OrchardSupplies, checkpoint: Extract<OrchardCheckpoint, { room: 'engine' }>) {
  const engine = createBellroot({ ...supply, dry: checkpoint.dry, span: checkpoint.route === 'span' ? 'high' : 'brace', stock: checkpoint.stock });
  if (checkpoint.seated === 1 || checkpoint.seated === 2) {
    return retryBellroot({ ...engine, seated: checkpoint.seated, pose: checkpoint.seated });
  }
  if (checkpoint.seated === 3) return { ...engine, seated: 3 as const, pose: 2 as const, phase: 'clear' as const };
  return engine;
}

export function createOrchard(dry: boolean, supply: OrchardSupplies, resume?: OrchardCheckpoint): OrchardState {
  const checkpoint = resume;
  const condition = checkpoint?.dry ?? dry, room = checkpoint?.room ?? 'span';
  const rooms = createOrchardRooms(condition, supply.kiln);
  if (checkpoint) {
    rooms.room = checkpoint.room === 'graft' ? 'graft' : 'complete';
    rooms.span = { ...rooms.span, route: checkpoint.route };
  }
  const engine = checkpoint?.room === 'engine' ? engineFor(supply, checkpoint) : null;
  return { room, tick: 0, epoch: 0, player: arrival(room), cleared: engine?.phase === 'clear', attempts: 0, dry: condition, rooms, engine, supply, checkpoint };
}

function orchardActor(player: Player, input?: RoamInput): OrchardActor {
  return { ...player, id: 'guest', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast,
    run: !!input?.run && player.gait === 'run' };
}

export function orchardGuide(world: OrchardState): OrchardRoomGuide {
  if (world.cleared) return { objective: 'Take the recovered rootstock back to Nahla.', detail: 'The intake is flowing through all three sides.',
    notice: '', prompt: 'Return to West Spring', warning: false };
  if (world.player.health <= 0) return { objective: 'Bashir carried you to the apron.', detail: 'The crew can return to the last unseated brake.',
    notice: '', prompt: 'Retry at the apron', warning: true };
  const actor = orchardActor(world.player);
  if (world.engine) return bellrootGuide(world.engine, actor);
  return orchardRoomsGuide(world.rooms, actor);
}

function fromRooms(world: OrchardState, actor: OrchardActor): OrchardState {
  const rooms = stepOrchardRooms(world.rooms, [actor], world.tick);
  if (rooms.room === world.room) return { ...world, rooms };
  const route = rooms.span.route;
  if (!route) return { ...world, rooms };
  if (rooms.room === 'graft') return { ...world, rooms, room: 'graft', epoch: world.epoch + 1, player: arrival('graft'),
    checkpoint: { room: 'graft', dry: world.dry, route } };
  const stock = rooms.graft.result;
  if (!stock) return { ...world, rooms };
  const checkpoint = { room: 'engine', dry: world.dry, route, stock, seated: 0 } as const;
  return { ...world, rooms, room: 'engine', epoch: world.epoch + 1, player: arrival('engine'), checkpoint,
    engine: engineFor(world.supply, checkpoint) };
}

export function stepOrchard(previous: OrchardState, input: RoamInput, scene: SpringScenery): OrchardState {
  if (previous.cleared) return previous;
  if (previous.player.health <= 0) {
    return previous.engine && input.interact ? { ...previous, engine: retryBellroot(previous.engine),
      attempts: previous.attempts + 1, player: arrival('engine'), epoch: previous.epoch + 1 } : previous;
  }
  const tick = previous.tick + 1;
  let player = walkVault(previous.player, input, scene);
  const swing = input.attack && (player.swingTick === null || tick - player.swingTick >= 21);
  if (swing) player = { ...player, swingTick: tick };
  const actor = orchardActor(player, { ...input, attack: swing });
  const world = { ...previous, tick, player };
  if (!previous.engine) return fromRooms(world, actor);
  const engine = stepBellroot(previous.engine, [actor], tick);
  if (engine.hits.includes(actor.id) && (player.hitTick === null || tick - player.hitTick >= 39)) {
    player = { ...player, hitTick: tick, health: Math.max(0, player.health - 1) };
  }
  const cleared = engine.phase === 'clear';
  const saved = previous.checkpoint, seated = engine.seated;
  const checkpoint: OrchardCheckpoint | undefined = saved?.room === 'engine' && seated > saved.seated && (seated === 1 || seated === 2 || seated === 3)
    ? { ...saved, seated } : saved;
  return { ...world, player, engine, checkpoint, cleared };
}
