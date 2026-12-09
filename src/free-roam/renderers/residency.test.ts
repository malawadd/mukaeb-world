import { describe, expect, it } from 'vitest';
import type { Camera3D } from '@pixi/3d';
import { project } from '../../playground/renderers/projection';
import { createRoam } from '../sim/world';
import { terrainColor } from './artPalette';
import { box, finish, shade, solidOutline, topScale } from './cubeArt';
import { createDetailStream, DETAIL_BUILDS_PER_FRAME, perspectiveDetails } from './detailStream';
import { basinCells, groundColor, groundPages, groundTiles, terrainVertexColor } from './groundArt';
import { clearBoom, followOrbit } from './orbitCamera';
import { makeOverheadProjector } from './overheadFaces';
import { writeTerrainNormal } from './terrainShading';

describe('Basin terrain residency', () => {
  it('uses one fixed floor covering all original cells and never makes a detached road mesh', () => {
    const pages = groundPages();
    expect(groundPages()).toBe(pages);
    expect(pages).toHaveLength(36);
    expect(basinCells).toHaveLength(576);
    const cell = basinCells.find(({ column, row }) => column === 3 && row === 1)!;
    expect(groundColor(cell, 55, 29, 0)).not.toBe(terrainColor(55, 29, 0));
    expect(groundTiles(cell)).toHaveLength(64);
  });

  it('joins neighboring terrain meshes on the shared two-unit height grid', () => {
    const coarse = basinCells.find(({ column, row }) => column === -10 && row === -12)!;
    const fine = basinCells.find(({ column, row }) => column === -10 && row === -11)!;
    const coarseTiles = groundTiles(coarse), fineTiles = groundTiles(fine);
    expect(coarseTiles).toHaveLength(64);
    expect(fineTiles).toHaveLength(64);
    const edge = (tiles: typeof coarseTiles) => Object.fromEntries(tiles.flatMap(({ corners }) => corners)
      .filter(({ z }) => z === -176).map(({ x, y, z }) => {
        const normal = new Float32Array(3);
        writeTerrainNormal(normal, 0, x, z);
        expect(Math.hypot(...normal)).toBeCloseTo(1, 6);
        return [x, { y, normal, color: terrainVertexColor(x, z) }];
      }));
    expect(new Set(Object.values(edge(coarseTiles)).map(({ y }) => y)).size).toBeGreaterThan(3);
    expect(edge(coarseTiles)).toEqual(edge(fineTiles));
  });

  it('buffers details around the player while selecting ahead of camera turns', () => {
    const player = { x: 0, z: 0 };
    const visible = (yaw: number) => perspectiveDetails(player, 0, 0, { position: { ...player, y: 2 }, yaw, halfFov: .48, lookDown: .53 });
    expect(visible(0).some(({ cell }) => cell.column === 0 && cell.row === -3)).toBe(true);
    expect(visible(Math.PI).some(({ cell }) => cell.column === 0 && cell.row === -3)).toBe(false);
    expect(visible(0).some(({ cell }) => cell.column === 0 && cell.row === 0)).toBe(true);
    expect(visible(Math.PI).some(({ cell }) => cell.column === 0 && cell.row === 0)).toBe(true);
  });

  it('limits construction and retains details through brief changes in visibility', () => {
    const stream = createDetailStream();
    const cells = basinCells.slice(0, 9).map((cell) => ({ cell, opacity: 1, priority: 1 }));
    let released = 0;
    const build = () => ({ setOpacity() {}, destroy: () => { released++; }, boxes: 8 });
    expect(stream.update(cells, 0, build, false).builds).toBe(DETAIL_BUILDS_PER_FRAME);
    expect(stream.update(cells, .016, build, false).builds).toBe(DETAIL_BUILDS_PER_FRAME);
    expect(stream.update(cells, .033, build, false).builds).toBe(1);
    expect(stream.update([], .05, build, false).residentCells).toBe(9);
    expect(stream.update(cells, .067, build, false).builds).toBe(0);
    for (let seconds = .12; seconds < 3; seconds += .04) stream.update([], seconds, build, false);
    expect(released).toBe(9);
  });
});

describe('Overhead faces', () => {
  it.each([undefined, 'outcrop'] as const)('preserves the projected top and tint for a %s outline', (shape) => {
    const cube = finish({ ...box(34.4, 1.3, -5.6, 1.4, 2.8, .74, 0x9a6251, -.83), alpha: .72 }, 'stone', shape);
    const faces: { points: number[]; tint: number; alpha: number }[] = [];
    makeOverheadProjector()(cube, (points, count, tint, alpha) => {
      faces.push({ points: Array.from(points.subarray(0, count * 2)), tint, alpha });
    });
    const expected = solidOutline(shape).flatMap(([a, b]) => {
      const u = a * cube.w * topScale(shape), v = b * cube.d * topScale(shape);
      const sine = Math.sin(cube.yaw!), cosine = Math.cos(cube.yaw!);
      const point = project(cube.x + u * cosine + v * sine, cube.y + cube.h, cube.z + v * cosine - u * sine);
      return [point.x, point.y];
    });
    const top = faces.at(-1)!;
    expect(top.tint).toBe(shade(cube.color, 1.12));
    expect(top.alpha).toBe(cube.alpha);
    expect(top.points).toHaveLength(expected.length);
    for (const [index, coordinate] of expected.entries()) expect(top.points[index]).toBeCloseTo(coordinate, 9);
    expect(faces.some((face) => face.alpha < top.alpha)).toBe(true);
  });
});

describe('Basin camera', () => {
  it('retracts in front of the cistern wall instead of passing through it', () => {
    const world = createRoam('dungeon');
    expect(clearBoom(world, { x: 0, y: 2, z: -18 }, { x: 0, y: 2, z: -24 })).toBeLessThan(.32);
    expect(clearBoom(world, { x: 0, y: 2, z: -16 }, { x: 0, y: 2.5, z: -18 })).toBe(1);
  });

  it('keeps a descending camera above the playing surface', () => {
    const world = createRoam();
    const distance = clearBoom(world, { x: 0, y: 2, z: 30 }, { x: 0, y: -.7, z: 34 });
    expect(distance).toBeGreaterThan(.5);
    expect(distance).toBeLessThan(.62);
  });

  it.each([
    ['dungeon', { x: -6.5, y: 1.15, z: -17.5 }, { x: -2.69, y: 3.73, z: -19.70 }],
    [undefined, { x: 16, y: 1.15, z: -62 }, { x: 26.52, y: 7.53, z: -59.18 }],
  ] as const)('stops the camera at the authored silhouette from %s', (start, focus, eye) => {
    expect(clearBoom(createRoam(start), focus, eye)).toBeLessThan(.97);
  });

  it('raises the view at a close cistern wall and returns to the requested pitch after retreating', () => {
    const room = createRoam('dungeon');
    const track = followOrbit({ position: { set() {} }, lookAt() {} } as unknown as Camera3D);
    const frame = { elapsed: 0, reducedMotion: false, load: 'baseline', camera: { yaw: Math.PI / 2, pitch: .53, zoom: 1 } } as const;
    const nearby = { ...room, player: { ...room.player, x: 11.67, y: 0, z: 15 } };
    const close = track(nearby, frame, 1.6);
    expect(close.lookDown).toBeGreaterThan(1.1);
    expect(close.position.y).toBeGreaterThan(2.35);
    expect(close.position.x).toBeLessThan(11.82);
    const center = { ...nearby, player: { ...nearby.player, x: 7 } };
    let returned = close;
    for (let i = 1; i <= 80; i++) returned = track(center, { ...frame, elapsed: i / 60 }, 1.6);
    expect(returned.lookDown).toBeLessThan(.62);
    expect(returned.position.x).toBeGreaterThan(10);
  });
});
