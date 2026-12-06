import { getSpell } from '../sim/spells/catalog';
import type { SpellEffect, SpellId, SpellProjectile } from '../sim/spells/types';
import { heightAt } from '../sim/terrain';
import type { Position, RoamSnapshot } from '../sim/types';
import type { RoamFrame } from '../sceneTypes';
import { box, finish, hash, type CubeArt } from './cubeArt';
import type { PropGroup } from './layoutArt';

export const spellColors: Record<SpellId, readonly [number, number]> = {
  'ember-bolt': [0xf16733, 0xffe199],
  'frost-shard': [0x3ab4c1, 0xdeffff],
  'clay-orb': [0xc78352, 0xffcea3],
  'ridge-lightning': [0xfbaa3c, 0xfff5be],
  'fault-ring': [0xc27043, 0xffcb6b],
  'sunthread-beam': [0xeaaa42, 0xffffcf],
};

function light(at: Position, w: number, h: number, d: number, color: number, yaw = 0, alpha = 1): CubeArt {
  return { ...finish(box(at.x, at.y, at.z, w, h, d, color, yaw), 'lamp', 'dressed'), alpha };
}

function between(origin: Position, at: Position, t: number): Position {
  return { x: origin.x + (at.x - origin.x) * t, y: origin.y + (at.y - origin.y) * t, z: origin.z + (at.z - origin.z) * t };
}

function traceDirection(at: Position, yaw: number, offset: number) {
  return { ...at, x: at.x + Math.sin(yaw) * offset, z: at.z + Math.cos(yaw) * offset };
}

function shot(projectile: SpellProjectile, tick: number, reduced: boolean) {
  const { id, position, yaw, startedTick } = projectile;
  const [shade, core] = spellColors[id];
  if (id === 'clay-orb') {
    const angle = reduced ? yaw : yaw + (tick - startedTick) * .18;
    return [
      finish(box(position.x, position.y - .27, position.z, .57, .56, .59, shade, angle), 'brick', 'dressed'),
      light({ ...position, y: position.y - .07 }, .66, .13, .66, core, angle),
      light(traceDirection(position, yaw, -.43), .14, .14, .37, shade, yaw, .58),
    ];
  }
  const width = id === 'ember-bolt' ? .28 : .23;
  const pieces = [light(position, width, width, .74, shade, yaw),
    light({ ...position, y: position.y + .06 }, width * .45, .14, .64, core, yaw)];
  for (let index = 1; index <= (reduced ? 2 : 5); index++) {
    const behind = traceDirection(position, yaw, -.22 * index);
    pieces.push(light({ ...behind, y: behind.y + Math.max(0, Math.sin(index + tick * .5)) * .19 * Number(!reduced) },
      width * (.75 - index * .076), .11, .32, index % 2 === 0 ? core : shade, yaw, .72 - index * .08));
  }
  return pieces;
}

function ray(effect: SpellEffect, reduced: boolean) {
  const { id, origin, at, yaw, startedTick } = effect;
  const [shade, core] = spellColors[id];
  const distance = Math.hypot(origin.x - at.x, origin.z - at.z);
  if (distance < .14) return [light(origin, .41, .40, .43, core, yaw)];
  const pieces: CubeArt[] = [];
  const strike = id === 'ridge-lightning';
  const count = Math.max(1, Math.ceil(distance / (strike && !reduced ? .49 : 1.1)));
  for (let index = 0; index < count; index++) {
    const point = between(origin, at, (index + .5) / count);
    if (strike && index > 0 && !reduced) {
      const twitch = (hash(index, startedTick, 671) - .50) * .41;
      point.x += Math.cos(yaw) * twitch;
      point.z -= Math.sin(yaw) * twitch;
      point.y += Math.abs(twitch) * 1.1;
    }
    pieces.push(light(point, strike ? .18 : .34, strike ? .18 : .29, distance / count + .14, shade, yaw, .88),
      light({ ...point, y: point.y + .085 }, strike ? .090 : .15, .12, distance / count + .19, core, yaw));
  }
  return pieces;
}

function shockwave(floorAt: (x: number, z: number) => number, effect: SpellEffect, age: number, reduced: boolean) {
  const [shade, core] = spellColors[effect.id];
  const count = reduced ? 10 : 18;
  const reach = getSpell('fault-ring').range;
  const radius = reduced ? reach : .7 + (reach - .7) * Math.min(1, age * 32 / 13);
  const pieces: CubeArt[] = [];
  for (let index = 0; index < count; index++) {
    const angle = index * Math.PI * 2 / count;
    const point = traceDirection(effect.at, angle, radius + (index % 2) * .18);
    const floor = floorAt(point.x, point.z);
    if (Math.abs(floor - effect.at.y) > 1.25) continue;
    pieces.push(finish(box(point.x, floor + .035, point.z, .55,
      reduced ? .29 : .17 + .44 * Math.max(0, Math.sin(Math.PI * age)), .31, shade, angle), 'stone', 'outcrop'),
      light({ ...point, y: floor + .08 }, .63, .046, .41, core, angle, 1 - age * .64));
  }
  return pieces;
}

function scatter(effect: SpellEffect, age: number, reduced: boolean) {
  const { at, id, yaw } = effect;
  const [shade, core] = spellColors[id];
  const pieces: CubeArt[] = [light({ ...at, y: at.y - .05 }, .37, .32, .37, core, yaw, 1 - age * .83)];
  for (let index = 0; index < (reduced ? 4 : 8); index++) {
    const angle = index * 2.399;
    const t = reduced ? .16 : age;
    const stride = (id === 'clay-orb' ? 2.6 : 1.01) * (.23 + t * .77);
    const point = traceDirection(at, angle, stride);
    pieces.push(light({ ...point, y: point.y + Math.sin(t * Math.PI) * (.38 + index * .04) },
      .17, .16, .24, index % 2 ? core : shade, angle, 1 - age * .88));
  }
  return pieces;
}

type InView = (x: number, z: number, radius?: number, y?: number) => boolean;

export function collectSpellArt(world: RoamSnapshot, frame: RoamFrame, within: InView): PropGroup[] {
  return readSpellArt(world, frame, within, (x, z) => heightAt(world.zone, x, z));
}

export function readSpellArt(world: Pick<RoamSnapshot, 'tick' | 'magic'>, frame: Pick<RoamFrame, 'reducedMotion'>,
  within: InView, floorAt: (x: number, z: number) => number): PropGroup[] {
  const groups: PropGroup[] = [];
  const append = (id: string, point: Position, boxes: CubeArt[]) => groups.push({ id: 'spell-' + id, ...point, boxes });
  const { tick, magic } = world;
  const { reducedMotion: reduced } = frame;
  if (magic.cast && tick - magic.cast.startedTick < getSpell(magic.cast.id).release) {
    const { id, origin, yaw, startedTick } = magic.cast;
    if (within(origin.x, origin.z, 2.1, origin.y)) {
      const progress = Math.min(1, (tick - startedTick + 3) / getSpell(id).release);
      const at = traceDirection({ ...origin, y: origin.y + 1.04 }, yaw, .87);
      const size = .12 + progress * .27;
      const [shade, core] = spellColors[id];
      append('gather', at, [
        light(at, size, size, size, shade, yaw + (reduced ? 0 : progress * 3.14), .84),
        light({ ...at, y: at.y + .08 }, size * .55, size * .55, size * .54, core, yaw),
      ]);
    }
  }
  for (const projectile of magic.projectiles) {
    const { position } = projectile;
    if (within(position.x, position.z, 1.4, position.y)) append(projectile.key, position, shot(projectile, tick, reduced));
  }
  for (const effect of magic.effects) {
    const center = between(effect.origin, effect.at, .5);
    const width = Math.hypot(effect.origin.x - effect.at.x, effect.origin.z - effect.at.z) * .5;
    if (!within(center.x, center.z, width + 3.4, center.y)) continue;
    const age = (tick - effect.startedTick) / (effect.endTick - effect.startedTick);
    const boxes = effect.id === 'fault-ring' ? shockwave(floorAt, effect, age, reduced)
      : effect.kind === 'beam' || effect.id === 'ridge-lightning' ? ray(effect, reduced)
      : scatter(effect, age, reduced);
    append(effect.key + '-' + effect.kind, effect.at, boxes);
  }
  return groups;
}
