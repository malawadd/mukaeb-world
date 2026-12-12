import type { GroundPoint } from '../playground/world';
import { marketCanWalk } from './marketCollision';

type Body = GroundPoint & { vx: number; vz: number; radius: number };
export type Walker = Body & { yaw: number; distance: number; walking: boolean; blocked: number };
export type Intent = GroundPoint & { speed: number; face?: number };
export const gap = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);

export function walker(x: number, z: number, yaw = 0): Walker {
  return { x, z, yaw, radius: .87, vx: 0, vz: 0, distance: 0, walking: false, blocked: 0 };
}

export function standing(p: GroundPoint, radius = 1) {
  return { x: p.x, z: p.z, vx: 0, vz: 0, radius };
}

export function clearSpot(p: GroundPoint, occupied: readonly Body[], radius = .87) {
  return marketCanWalk(p.x, p.z, .78) && occupied.every(o => gap(p, o) >= radius + o.radius);
}

const alternatives = [0, 24, -24, 45, -45, 68, -68, 90, -90, 115, -115, 141, -141, 180]
  .map(degrees => ({ cos: Math.cos(degrees * Math.PI / 180), sin: Math.sin(degrees * Math.PI / 180) }));

// Choose a safe step, then anticipate where neighbours will be in a half second.
// Advancing in priority order reserves the new footprint for every subsequent mover.
export function steer(actor: Walker, target: Intent, occupied: readonly Body[], dt: number, player: Body) {
  const near = occupied.filter(o => o !== actor && Math.abs(o.x - actor.x) < 4.8 && Math.abs(o.z - actor.z) < 4.8);
  const distance = gap(actor, target);
  const fromPlayer = gap(player, actor);
  const yieldToPlayer = fromPlayer < player.radius + actor.radius + .08;
  const dx = yieldToPlayer ? actor.x - player.x : target.x - actor.x;
  const dz = yieldToPlayer ? actor.z - player.z : target.z - actor.z;
  const yaw = Math.atan2(dx, dz);
  const speed = yieldToPlayer ? 4.6 : distance < .045 ? 0 : Math.min(target.speed, distance / dt);
  const pathX = Math.sin(yaw), pathZ = Math.cos(yaw);
  let vx = 0, vz = 0, best = -.3;
  if (speed) for (const { cos, sin } of alternatives) {
    const ux = pathX * cos + pathZ * sin, uz = pathZ * cos - pathX * sin;
    const ax = ux * speed, az = uz * speed;
    const x = actor.x + ax * dt, z = actor.z + az * dt;
    if (!marketCanWalk(x, z, .78)) continue;
    let score = cos + .1 * sin + (actor.vx * ux + actor.vz * uz) * .09;
    const look = Math.min(distance, speed * .46);
    if (!marketCanWalk(actor.x + ux * look, actor.z + uz * look, .78)) score -= .64;
    for (const other of near) {
      const px = other.x - actor.x, pz = other.z - actor.z;
      const current = px * px + pz * pz;
      const reach = actor.radius + other.radius;
      const next = (x - other.x) ** 2 + (z - other.z) ** 2;
      if (next < Math.min(current, reach ** 2) - 1e-8) { score = -Infinity; break; }
      const rx = ax - other.vx, rz = az - other.vz;
      const t = Math.min(.68, Math.max(0, (rx * px + rz * pz) / (rx * rx + rz * rz + 1e-6)));
      const predicted = Math.hypot(px - rx * t, pz - rz * t);
      if (next < current && predicted < reach + .1) score -= Math.min(2.8, 1.95 * (reach + .1 - predicted));
    }
    if (score > best) { best = score; vx = ax; vz = az; }
    if (cos === 1 && score > .97) break;
  }
  actor.vx = vx;
  actor.vz = vz;
  actor.x += vx * dt;
  actor.z += vz * dt;
  actor.walking = vx !== 0 || vz !== 0;
  actor.distance += Math.hypot(vx, vz) * dt;
  const facing = actor.walking ? Math.atan2(vx, vz) : target.face ?? actor.yaw;
  const turn = Math.atan2(Math.sin(facing - actor.yaw), Math.cos(facing - actor.yaw));
  actor.yaw += Math.max(-dt * 6.8, Math.min(dt * 6.8, turn));
  actor.blocked = distance > .18 && gap(actor, target) > distance - dt * .2 ? actor.blocked + dt : 0;
}
