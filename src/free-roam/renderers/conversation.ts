import { ROAM_STEP } from '../sim/movement';
import type { Dialogue, RoamSnapshot } from '../sim/types';

export function roamLineSeconds(dialogue: Dialogue, elapsed: number) {
  return Math.max(0, elapsed - (dialogue.startedTick ?? 0) * ROAM_STEP);
}

export function avatarFacing({ dialogue, life, player, zone }: RoamSnapshot) {
  if (!dialogue || player.ride !== 'foot') return player.yaw;
  const partner = dialogue.npcId && life.npcs.find(({ id, zone: at }) => id === dialogue.npcId && at === zone);
  const point = partner || dialogue.inspectionPoint;
  if (!point) return player.yaw;
  const x = point.x - player.x, z = point.z - player.z;
  return Math.hypot(x, z) < .06 ? player.yaw : Math.atan2(x, z);
}
