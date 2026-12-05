import { expect, it } from 'vitest';
import { getSpell } from '../sim/spells/catalog';
import { createRoam } from '../sim/world';
import { collectSpellArt } from './spellArt';

it('shows Fault Ring expanding to the gameplay damage radius in both motion settings', () => {
  const world = createRoam();
  const point = { x: 0, y: 0, z: 30 };
  world.magic.effects = [{
    key: 'fault-test', id: 'fault-ring', kind: 'impact', at: point, origin: point, yaw: 0, startedTick: 0, endTick: 32,
  }];
  const spread = (tick: number, reducedMotion: boolean) => {
    const [group] = collectSpellArt({ ...world, tick }, { elapsed: tick / 60, load: 'baseline', reducedMotion }, () => true);
    return Math.max(...group.boxes.map((piece) => Math.hypot(piece.x - point.x, piece.z - point.z)));
  };
  const reach = getSpell('fault-ring').range;
  expect(spread(1, false)).toBeLessThan(1.2);
  expect(spread(14, false)).toBeGreaterThanOrEqual(reach);
  expect(spread(1, true)).toBeGreaterThanOrEqual(reach);
});
