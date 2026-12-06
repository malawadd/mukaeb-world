import { describe, expect, it } from 'vitest';
import { guildCallCycle, guildWorkAtFrame, guildWorkBeat, guildWorkHoldsTool, guildWorkSpriteFrames,
  guildWorkSpriteRow, sampleGuildWork } from './guildWork';
import type { GuildCostume } from '../rig/guildCostume';

const roles: readonly GuildCostume[] = ['registrar', 'directory', 'crier', 'comptroller'];
const palm = (role: GuildCostume, frame: number) => sampleGuildWork(role, frame).rightHand.position;

describe('Guild clerk work', () => {
  it('keeps a staggered eight-second loop stable across renderers', () => {
    expect(new Set(roles.map((role) => guildWorkBeat(role, 0, false).frame)).size).toBe(4);
    for (const role of roles) {
      expect(guildWorkBeat(role, 0, false)).toEqual(guildWorkBeat(role, 8, false));
      expect(sampleGuildWork(role, 192)).toEqual(sampleGuildWork(role, 0));
    }
  });

  it('drops the registrar stamp twice after a distinct windup', () => {
    for (const frame of [60, 96]) {
      expect(palm('registrar', frame - 5)[1]).toBeGreaterThan(palm('registrar', frame)[1] + .28);
      expect(guildWorkAtFrame('registrar', frame)).toMatchObject({ event: 'stamp', pulse: 1, tool: true });
    }
    expect(guildWorkAtFrame('registrar', 96).count).toBe(2);
    expect(guildWorkAtFrame('registrar', 110).event).toBe(null);
  });

  it('draws the map across the worktop, lifts the pen, and checks the route', () => {
    expect(palm('directory', 72)[0]).toBeGreaterThan(palm('directory', 42)[0] + .3);
    expect(palm('directory', 79)[1]).toBeGreaterThan(palm('directory', 72)[1] + .13);
    expect(guildWorkAtFrame('directory', 72)).toMatchObject({ event: 'mark', tool: true });
    expect(guildWorkAtFrame('directory', 170).tool).toBe(false);
  });

  it('lifts the horn, calls, and puts it away before greeting', () => {
    expect(guildWorkAtFrame('crier', 24).tool).toBe(false);
    expect(palm('crier', 61)[1]).toBeGreaterThan(palm('crier', 37)[1] + .6);
    expect(sampleGuildWork('crier', 76).faceReaction?.mouth).toBe(1);
    expect(guildWorkAtFrame('crier', 78).event).toBe('call');
    expect(guildWorkAtFrame('crier', 79).event).toBe(null);
    expect(guildWorkAtFrame('crier', 142).tool).toBe(false);
  });

  it('keeps one subtitle through the horn burst, spoken offer, and global clock wrap', () => {
    expect(guildCallCycle(6.74)).toBe(null);
    expect(guildCallCycle(6.75)).toBe(1);
    expect(guildCallCycle(7.8)).toBe(1);
    expect(guildCallCycle(8.5)).toBe(1);
    expect(guildCallCycle(9.4)).toBe(null);
  });

  it('counts three coins across the ledger and releases each coin after it lands', () => {
    expect(palm('comptroller', 21)[0]).toBeGreaterThan(palm('comptroller', 43)[0] + 1);
    for (const [index, frame] of [43, 82, 124].entries()) {
      expect(guildWorkAtFrame('comptroller', frame)).toMatchObject({ count: index + 1, event: 'coin', tool: true });
      expect(guildWorkAtFrame('comptroller', frame + 2).tool).toBe(false);
    }
  });

  it('bakes the same held-tool state and keeps reduced motion on a still with no cue', () => {
    for (const role of roles) {
      for (let tick = 0; tick < 8; tick += .071) {
        const frame = guildWorkSpriteFrames(role)[guildWorkSpriteRow(role, tick, false)];
        expect(guildWorkHoldsTool(role, frame)).toBe(guildWorkBeat(role, tick, false).tool);
      }
      expect(guildWorkBeat(role, 1, true)).toEqual(guildWorkBeat(role, 6, true));
      expect(guildWorkBeat(role, 1, true)).toMatchObject({ event: null, pulse: 0, count: 0 });
    }
  });
});
