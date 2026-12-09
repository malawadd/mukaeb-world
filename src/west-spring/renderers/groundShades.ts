import type { Graphics } from 'pixi.js';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { project } from '../../playground/renderers/projection';
import type { SpringScenery } from '../rendererTypes';
import { springSun, type GroundShade } from './surfaceArt';

const floorTint = 0x493b4e;
const terrainPadding = .10;

export function paintsOnGround(group: PropGroup, heightAt: SpringScenery['heightAt']) {
  return group.boxes.length > 0 && group.boxes.every((piece) =>
    piece.h < .15 && piece.finish !== 'water' && piece.y <= heightAt(piece.x, piece.z) + .15);
}

function terrainShadow(g: Graphics, scene: SpringScenery, shade: GroundShade) {
  const { rx, rz, opacity, height = 0, tint = floorTint, yaw = 0 } = shade;
  const x = shade.x - springSun.x / springSun.y * height;
  const z = shade.z - springSun.z / springSun.y * height;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (const [radius, alpha] of [[1.16, .33], [.82, .47], [.51, .36]]) {
    const points: number[] = [];
    for (let index = 0; index < 24; index++) {
      const a = index * Math.PI / 12;
      const u = Math.cos(a) * rx * radius, v = Math.sin(a) * rz * radius;
      const wx = x + u * cos + v * sin, wz = z + v * cos - u * sin;
      const point = project(wx, scene.heightAt(wx, wz) + terrainPadding, wz);
      points.push(point.x, point.y);
    }
    g.poly(points).fill({ color: tint, alpha: opacity * alpha });
  }
}

function buildingShade(group: PropGroup, scene: SpringScenery): GroundShade[] {
  const elevated = group.boxes.filter((box) => box.h >= .19 && box.w * box.d >= .65 && box.finish !== 'water');
  if (!elevated.length) return [];
  const centers = bounds(elevated.map(({ x, y, z, h, w, d }) => ({ x, z, y, h, w, d })));
  const { x, z, high, rx, rz } = centers;
  const height = Math.min(5, Math.max(0, high - scene.heightAt(x, z)));
  return [{ x, z, rx: Math.min(7.0, rx + .2), rz: Math.min(2.7, rz + .3), height: height * .43, opacity: .17 },
    { x, z, rx: Math.min(5.0, rx + .45), rz: Math.min(1.9, rz + .26), opacity: .11 }];
}

function bounds(boxes: readonly Pick<CubeArt, 'x' | 'y' | 'z' | 'w' | 'h' | 'd'>[]) {
  let left = Infinity, right = -Infinity, near = Infinity, far = -Infinity, low = Infinity, high = -Infinity;
  for (const { x, y, z, w, h, d } of boxes) {
    left = Math.min(left, x - w / 2);
    right = Math.max(right, x + w / 2);
    near = Math.min(near, z - d / 2);
    far = Math.max(far, z + d / 2);
    low = Math.min(low, y);
    high = Math.max(high, y + h);
  }
  return { x: (left + right) / 2, z: (near + far) / 2, rx: (right - left) * .5, rz: (far - near) * .5, low, high };
}

function shadeTree(g: Graphics, scene: SpringScenery, stem: Position, width: number, height: number) {
  terrainShadow(g, scene, { x: stem.x, z: stem.z, rx: .88, rz: .68, opacity: .22 });
  terrainShadow(g, scene, { x: stem.x, z: stem.z, rx: width * .82, rz: width * .63, height: height * .9, opacity: .23, yaw: -.56 });
}

export function paintSpringGroundShades(g: Graphics, scene: SpringScenery) {
  const triangles = new Set<string>();
  for (const surface of scene.surfaces ?? []) {
    if (!/(?:palm|fruit|orchard-tree)/.test(surface.id) || !surface.vertices.length) continue;
    triangles.add(surface.id);
    const { x, z, low, high, rx, rz } = bounds(surface.vertices.map((vertex) => ({ ...vertex, w: 0, h: 0, d: 0 })));
    shadeTree(g, scene, surface.sortAt ?? { x, y: low, z }, Math.max(rx, rz), high - low);
  }
  for (const group of scene.art) {
    if (!group.boxes.length || triangles.has(group.id) || paintsOnGround(group, scene.heightAt)) continue;
    if (/(?:palm|fruit|orchard-tree)/.test(group.id)) {
      const { low, high, rx, rz } = bounds(group.boxes);
      shadeTree(g, scene, group, Math.max(rx, rz), high - low);
    } else if (/(?:arrival-|gallery-|parapet|spillway-mass|porch|pavilion|pump|market)/.test(group.id)) {
      for (const shade of buildingShade(group, scene)) terrainShadow(g, scene, shade);
    }
  }
  for (const shade of scene.shades ?? []) terrainShadow(g, scene, shade);
}
