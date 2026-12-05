import { Geometry3D } from '@pixi/3d';
import { solidOutline, topScale, type Silhouette } from './cubeArt';

type Point = readonly [number, number, number];
const uv = [[0, 1], [1, 1], [1, 0], [0, 0]];

export function buildArtGeometry(shape: Silhouette) {
  const outline = solidOutline(shape);
  const shrink = topScale(shape);
  const top = outline.map(([x, z]) => [x * shrink, .5, z * shrink] as const);
  const bottom = outline.map(([x, z]) => [x, -.5, z] as const);
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [];

  function triangle(a: Point, b: Point, c: Point, indices?: readonly number[]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal) || 1;
    for (const [i, point] of [a, b, c].entries()) {
      positions.push(...point);
      normals.push(...normal.map((axis) => axis / length));
      const map = indices ? uv[indices[i]] : [point[0] + .5, point[2] + .5];
      uvs.push(...map);
    }
  }

  for (let side = 0; side < outline.length; side++) {
    const next = (side + 1) % outline.length;
    triangle(bottom[side], top[side], top[next], [0, 3, 2]);
    triangle(bottom[side], top[next], bottom[next], [0, 2, 1]);
    triangle([0, .5, 0], top[next], top[side]);
    triangle([0, -.5, 0], bottom[side], bottom[next]);
  }

  return new Geometry3D({ positions: new Float32Array(positions), normals: new Float32Array(normals), uvs: new Float32Array(uvs) });
}
