import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';

export function vaultSpawn(z: number): Player {
  return { x: 0, z, y: 0, yaw: Math.PI, gait: 'idle', ride: 'foot', speed: 0,
    health: 6, swingTick: null, hitTick: null, dismountQueued: false };
}

export function walkVault(player: Player, input: RoamInput, scene: SpringScenery) {
  const length = Math.hypot(input.x, input.z);
  if (!length) return { ...player, speed: 0, gait: 'idle' as const };
  const stride = (input.run ? 6.85 : 4.35) / 60;
  const dx = input.x * stride / length, dz = input.z * stride / length;
  let at = player;
  for (const shift of [[dx, 0], [0, dz]]) {
    if (!shift[0] && !shift[1]) continue;
    const x = at.x + shift[0], z = at.z + shift[1], y = scene.heightAt(x, z);
    if (!scene.blocked({ x, y, z }, .39, 2.66) && Math.abs(y - at.y) < .14) at = { ...at, x, y, z };
  }
  const speed = Math.hypot(at.x - player.x, at.z - player.z) * 60;
  return { ...at, yaw: Math.atan2(input.x, input.z), speed, gait: speed > 5.2 ? 'run' as const : speed > .1 ? 'walk' as const : 'idle' as const };
}
