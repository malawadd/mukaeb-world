import { describe, expect, it } from 'vitest';
import { distance } from './collision';
import { cargoPosition, cisternServiceSupply } from './life';
import { onGround, SUPPLY_POINTS } from './lifeLayout';
import { POINTS } from './layout';
import { DAY_TICKS, dayAt } from './npcWork';
import { shuttleAt, SHUTTLE_CYCLE_TICKS } from './traffic';
import type { Point, RoamInput, RoamSnapshot } from './types';
import { createRoam, EMPTY_INPUT, stepRoam } from './world';

function run(world: RoamSnapshot, ticks = 1, input: Partial<RoamInput> = {}) {
  const controls = { ...EMPTY_INPUT, ...input };
  for (let tick = 0; tick < ticks; tick++) world = stepRoam(world, controls);
  return world;
}

function place(world: RoamSnapshot, at: Point): RoamSnapshot {
  return { ...world, player: { ...world.player, ...onGround(at) } };
}

function supply(world: RoamSnapshot) { return world.life.delivery; }

describe('Windscar daily life and cargo', () => {
  it('uses an eight-minute calendar with continuous light at every boundary', () => {
    expect(DAY_TICKS).toBe(28800);
    expect([0, .2, .61, .8].map((part) => dayAt(Math.round(part * DAY_TICKS)).phase)).toEqual(['dawn', 'day', 'dusk', 'night']);
    expect(dayAt(DAY_TICKS)).toEqual(dayAt(0));
    for (const fraction of [0, .17, .19, .55, .72, .91, 1]) {
      const tick = Math.round(fraction * DAY_TICKS);
      if (tick === 0) continue;
      expect(Math.abs(dayAt(tick).daylight - dayAt(tick - 1).daylight)).toBeLessThan(.002);
    }
    expect(dayAt(.8 * DAY_TICKS).lanterns).toBeGreaterThan(.9);
    expect(dayAt(.4 * DAY_TICKS).lanterns).toBe(0);
  });

  it('shows each automatic ownership handoff and reaches Iris within a thirty-second trip', () => {
    let world = createRoam();
    const owners = [supply(world).owner];
    for (let tick = 0; tick < 1800; tick++) {
      world = stepRoam(world);
      const cargo = supply(world);
      if (owners.at(-1) !== cargo.owner) owners.push(cargo.owner);
    }
    expect(owners).toEqual(['depot', 'nima', 'rack', 'shuttle', 'crossing', 'porter', 'stockpile']);
    expect(supply(world)).toMatchObject({ completed: 1, assisted: 0 });
    expect(cargoPosition(world, 'stockpile', false)).toEqual(onGround(SUPPLY_POINTS.stockpile));
    expect(supply(run(world, 600)).completed).toBe(1);
  });

  it('accepts player help into the same logistics while retaining a single owner', () => {
    const depot = place(createRoam(), SUPPLY_POINTS.spare);
    const carrying = run(depot, 1, { interact: true });
    expect(supply(carrying).helpOwner).toBe('player');
    expect(run(carrying, 1, { launch: true }).player.ride).toBe('foot');
    const setDown = run(place(carrying, { x: -6.4, z: 15 }), 1, { interact: true });
    expect(supply(setDown).helpOwner).toBe('depot');
    expect(distance(supply(setDown).helpGround, SUPPLY_POINTS.spare)).toBeGreaterThan(2);
    const pickedUp = run(place(setDown, supply(setDown).helpGround), 1, { interact: true });
    const loaded = run(place(pickedUp, SUPPLY_POINTS.rack), 1, { interact: true });
    expect(supply(loaded).helpOwner).toBe('rack');
    expect(supply(run(loaded, 1720)).helpOwner).toMatch(/crossing|porter/);
    const delivered = run(loaded, 2800);
    expect(supply(delivered)).toMatchObject({ owner: 'stockpile', helpOwner: 'stockpile', completed: 2, assisted: 1 });
    expect(supply(run(delivered, 600)).assisted).toBe(1);
  });

  it('raises the delivered crate from the Cistern stockpile to the service deck', () => {
    const start = createRoam();
    expect(cisternServiceSupply(start)).toBeNull();
    const world = run(start, 1800);
    const atArrival = { ...world, tick: world.life.delivery.lastArrival };
    const stockpile = cisternServiceSupply(atArrival)!;
    const onWinch = cisternServiceSupply({ ...atArrival, tick: atArrival.tick + 150 })!;
    expect(stockpile).toEqual(onGround(SUPPLY_POINTS.stockpile));
    expect(onWinch.y).toBeGreaterThan(stockpile.y);
    expect(onWinch.y).toBeLessThan(10.8);
    expect(cisternServiceSupply({ ...atArrival, tick: atArrival.tick + 271 })).toEqual({ x: 36.85, z: -38, y: 10.8 });
  });

  it('pauses Nima alone while talking, then resumes work with the cart schedule intact', () => {
    const start = place(createRoam(), { x: -1.75, z: 12.6 });
    const talking = run(start, 1, { interact: true });
    expect(talking.dialogue?.npcId).toBe('stablehand');
    const afterDeparture = run(talking, 530);
    expect(afterDeparture.life.npcs[0]).toMatchObject({ x: -1.5, z: 12, activity: 'talk' });
    expect(afterDeparture.vehicles.shuttle).toEqual(shuttleAt(afterDeparture.tick));
    expect(supply(afterDeparture).owner).toBe('depot');
    const finishedTalking = run(afterDeparture, 1, { interact: true });
    expect(finishedTalking.dialogue).toBeNull();
    expect(supply(run(finishedTalking, SHUTTLE_CYCLE_TICKS + 1800)).completed).toBe(1);
  });

  it('lets a conversation with Bram end naturally on departure', () => {
    const start = place(createRoam(), { x: -13.0, z: 11.1 });
    const talking = run(start, 1, { interact: true });
    expect(talking.dialogue?.npcId).toBe('driver');
    const inTransit = run(talking, 485);
    expect(inTransit.dialogue).toBeNull();
    expect(inTransit.life.npcs[1].activity).toBe('drive');
    expect(inTransit.vehicles.shuttle).toEqual(shuttleAt(inTransit.tick));
  });

  it('keeps eight residents walking and preserves work through cistern visits', () => {
    const start = createRoam();
    const elsewhere = place(start, { x: POINTS.portal.x, z: POINTS.portal.z + 1 });
    const downstairs = run(elsewhere, 1, { interact: true });
    expect(downstairs.zone).toBe('cistern');
    let simulated = downstairs;
    const walking = new Set<string>();
    for (let tick = 0; tick < 1850; tick++) {
      simulated = stepRoam(simulated);
      for (const npc of simulated.life.npcs) {
        if (npc.role === 'resident' && npc.speed > .8) walking.add(npc.id);
      }
    }
    const back = run(place(simulated, { x: 0, z: 19 }), 1, { interact: true });
    expect(back.zone).toBe('basin');
    expect(supply(back).completed).toBe(1);
    const residents = back.life.npcs.filter(({ role }) => role === 'resident');
    expect(residents).toHaveLength(8);
    expect(walking).toEqual(new Set(residents.map(({ id }) => id)));
    expect(back.life.day).toEqual(dayAt(back.tick));
  });
});
