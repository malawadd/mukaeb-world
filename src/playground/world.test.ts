import { describe, expect, it } from 'vitest';
import { createWorld, LEVEL, stepWorld, type WorldInput, type WorldState } from './world';

const idle = { x: 0, z: 0, interact: false };
const interact = { ...idle, interact: true };

function tick(state: WorldState, count: number, input = idle) {
  for (let frame = 0; frame < count; frame++) state = stepWorld(state, input);
  return state;
}

function at(state: WorldState, x: number, z: number) {
  return { ...state, player: { ...state.player, x, z } };
}

describe('Saltglass Gate simulation', () => {
  it('requires proximity for interactions and pauses movement while the keeper speaks', () => {
    const initial = stepWorld(createWorld(), interact);
    expect(initial.dialogue).toBe(false);
    const nearGuide = at(initial, LEVEL.guide.x + 1, LEVEL.guide.z);
    const talking = stepWorld(nearGuide, interact);
    expect(talking).toMatchObject({ clueSeen: true, dialogue: true, prompt: 'guide' });
    expect(stepWorld(talking, { ...idle, x: 1 })).toBe(talking);
    expect(stepWorld(talking, interact).dialogue).toBe(false);
  });

  it('commits the same cube at contact and completes only after walking through', () => {
    const nearCube = at(createWorld(), LEVEL.pickup.x, LEVEL.pickup.z + 1);
    const reaching = stepWorld(nearCube, interact);
    expect(reaching.action?.kind).toBe('pickup');
    expect(tick(reaching, 20, interact).cube).toBe('pedestal');
    const afterContact = tick(reaching, 28, interact);
    expect(afterContact.cube).toBe('held');

    // A freshly attached renderer receives the same authoritative snapshot during the transfer.
    const resumed = JSON.parse(JSON.stringify(afterContact)) as WorldState;
    expect(tick(resumed, 19, interact)).toEqual(tick(afterContact, 19, interact));
    const nearSocket = at(tick(afterContact, 19), LEVEL.socket.x, LEVEL.socket.z + 1);
    const placing = stepWorld(nearSocket, interact);
    expect(placing.action?.kind).toBe('place');
    expect(tick(placing, 20).gateOpen).toBe(false);
    const opened = tick(placing, 48, interact);
    expect(opened).toMatchObject({ cube: 'socket', gateOpen: true, complete: false, action: null });
    const through = tick(at(opened, LEVEL.gate.x, LEVEL.gate.z + 2), 140, { ...idle, z: -1 });
    expect(through.complete).toBe(true);
    expect(stepWorld(through, interact)).toBe(through);
    expect(createWorld()).toMatchObject({ cube: 'pedestal', gateOpen: false, complete: false });
  });

  it('keeps the gate and walls solid and normalizes diagonal speed', () => {
    const outsideGate = at(createWorld(), LEVEL.gate.x, LEVEL.gate.z + 2);
    const blocked = tick(outsideGate, 70, { ...idle, z: -1 });
    expect(blocked.player.z).toBeGreaterThan(LEVEL.gate.z + LEVEL.gate.depth / 2);
    expect(stepWorld(blocked, interact).notice).toBe('locked');
    const beforeWall = at(createWorld(), -4, -5);
    expect(tick(beforeWall, 90, { ...idle, z: -1 }).player.z).toBeGreaterThan(-6.4);

    const straight: WorldInput = { ...idle, x: 1 };
    const diagonal: WorldInput = { ...straight, z: -1 };
    const drift = (input: WorldInput) => {
      const { player } = tick(createWorld(), 10, input);
      return Math.hypot(player.x - LEVEL.spawn.x, player.z - LEVEL.spawn.z);
    };
    expect(drift(straight)).toBeCloseTo(drift(diagonal));
  });
});
