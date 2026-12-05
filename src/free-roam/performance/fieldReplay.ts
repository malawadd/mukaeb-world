import { FIELD_ACTIVITIES, FIELD_FINDS, fieldSitesById } from '../sim/field/content';
import { distance } from '../sim/collision';
import { groundHeight } from '../sim/terrain';
import type { Point, RoamInput, RoamSnapshot } from '../sim/types';
import { EMPTY_INPUT, stepRoam } from '../sim/world';

const tile = FIELD_FINDS.find(({ id }) => id === 'soft-print')!;
const trackhead = fieldSitesById.get('trackhead')!;
const activity = FIELD_ACTIVITIES.find(({ id }) => id === 'northwatch-tracks');
const tracks = activity?.mode === 'tracking' ? activity.tracks : [];

export function fieldTraceStart(world: RoamSnapshot) {
  const x = trackhead.x + .1, z = trackhead.z + 1;
  return stepRoam({ ...world, player: { ...world.player, x, z, y: groundHeight(x, z) } });
}

function move(world: RoamSnapshot, target: Point): RoamInput {
  return { ...EMPTY_INPUT, x: target.x - world.player.x, z: target.z - world.player.z, run: true };
}

function playChallenge(world: RoamSnapshot): RoamInput | null {
  if (world.field.bestTimes['northwatch-tracks'] !== undefined) return null;
  if (!world.field.finds.includes(tile.id)) {
    return world.prompt?.id === 'find-' + tile.id ? { ...EMPTY_INPUT, interact: true } : move(world, tile);
  }
  if (world.field.activeTrial?.id !== 'northwatch-tracks') {
    return world.prompt?.id === 'start-northwatch-tracks' ? { ...EMPTY_INPUT, interact: true } : move(world, trackhead);
  }
  const stage = world.field.activeTrial.nextGate;
  const point = tracks[stage];
  if (!point) return null;
  return world.prompt?.id === 'track-' + (stage + 1) ? { ...EMPTY_INPUT, interact: true } : move(world, point);
}

export function fieldTraceInput(world: RoamSnapshot): RoamInput {
  const player = world.player;
  if (world.dialogue) return { ...EMPTY_INPUT, interact: true };
  const challenge = playChallenge(world);
  if (challenge) return challenge;
  const opponents = world.frontier.enemies.filter(({ health, pocket }) => health > 0 && pocket === 'watch-pack');
  const target = opponents.reduce<RoamSnapshot['frontier']['enemies'][number] | undefined>(
    (closest, enemy) => !closest || distance(player, enemy) < distance(player, closest) ? enemy : closest, undefined);
  if (!target) return { ...EMPTY_INPUT, z: 1, run: true };
  const aim = Math.atan2(target.x - player.x, target.z - player.z);
  const close = distance(player, target);
  const facing = Math.cos(aim - player.yaw) > .88;
  if (!world.frontier.engaged || close > 9 || !facing) return move(world, target);
  if (close < 3.05 && world.magic.focus >= 2) return { ...EMPTY_INPUT, selectSpell: 'fault-ring', cast: true };
  if (world.magic.focus >= 1) return { ...EMPTY_INPUT, selectSpell: 'frost-shard', cast: true };
  return { ...EMPTY_INPUT, attack: close < 2.1 };
}
