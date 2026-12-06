import { describe, expect, it } from 'vitest';
import { box } from '../free-roam/renderers/cubeArt';
import { clearRoamPosition, plazaSceneryVisible, prepareRoamCamera } from './labRoamCamera';

const player = { x: 0, z: 0 };
const eye = { x: 0, y: 7, z: 9 };
const roof = { x: 0, z: 5.15, boxes: [box(0, 0, 5.15, 3, 5.8, 2, 0)] };

describe('market roam camera', () => {
  it('keeps the normal framing along a clear street or below a high canopy', () => {
    const wallAway = { x: 9, z: 5, boxes: [box(9, 0, 5, 4, 8, 4, 0)] };
    const canopy = { x: 0, z: 2, boxes: [box(0, 5, 2, 3, .3, 2, 0)] };
    const camera = prepareRoamCamera([wallAway, canopy]);
    expect(camera(player, eye)).toEqual({ y: 7, reach: 1 });
    expect(clearRoamPosition(player, eye, 7, 1)).toEqual(eye);
  });

  it('raises the viewpoint when a roof falls between the avatar and camera', () => {
    const camera = prepareRoamCamera([roof]);
    const raised = camera(player, eye);
    expect(raised.y).toBeGreaterThan(11);
    expect(raised.reach).toBe(1);
    const clear = camera({ x: -8, z: 0 }, { ...eye, x: -8 }, raised.y - 1);
    expect(clear.y).toBeCloseTo(raised.y - 1);
  });

  it('pulls the view in front of a close wall without an unbounded lift', () => {
    const nearWall = { x: 0, z: 2, boxes: [box(0, 0, 2, 4, 7, 1, 0)] };
    const camera = prepareRoamCamera([nearWall]);
    const solved = camera(player, eye, 30);
    const safe = clearRoamPosition(player, eye, solved.y, solved.reach);
    expect(solved.y).toBeCloseTo(12.8);
    expect(solved.reach).toBeLessThan(.3);
    expect(safe.y).toBeGreaterThanOrEqual(eye.y);
    expect(safe.z).toBeLessThan(1.5);
  });

  it('uses the yaw of diagonal scenery instead of clipping through its corners', () => {
    const diagonal = { x: 2.4, z: 5, boxes: [box(2.4, 0, 5, 7, 5.6, .48, 0, Math.PI / 4)] };
    expect(prepareRoamCamera([diagonal])(player, eye).y).toBeGreaterThan(7);
    const straight = { ...diagonal, boxes: [{ ...diagonal.boxes[0], yaw: Math.PI / 2 }] };
    expect(prepareRoamCamera([straight])(player, eye)).toEqual({ y: 7, reach: 1 });
  });

  it('leaves the existing Guild hall and gate cutaways in control of hidden pieces', () => {
    const cutoff = { ...roof, cutaway: { x: 0, z: 0, w: 6, d: 3 } };
    expect(plazaSceneryVisible(cutoff, player, eye)).toBe(false);
    expect(prepareRoamCamera([cutoff])(player, eye)).toEqual({ y: 7, reach: 1 });
    const arch = { ...roof, cameraCutout: true };
    expect(plazaSceneryVisible(arch, player, eye)).toBe(false);
    expect(plazaSceneryVisible(arch, player, { ...eye, z: 3 })).toBe(true);
  });
});
