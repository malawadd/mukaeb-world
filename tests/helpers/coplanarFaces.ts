import { Vector3 } from 'three';
import { solidOutline, topScale, type CubeArt } from '../../src/free-roam/renderers/cubeArt';

// A separating axis in either convex polygon's plane permits touching edges.
function overlap(a: Vector3[], b: Vector3[], normal: Vector3) {
  for (const points of [a, b]) {
    for (const [i, vertex] of points.entries()) {
      const axis = points[(i + 1) % points.length].clone().sub(vertex).cross(normal).normalize();
      const u = a.map(p => p.dot(axis)), v = b.map(p => p.dot(axis));
      if (Math.max(...u) <= Math.min(...v) + 1e-5 || Math.max(...v) <= Math.min(...u) + 1e-5) return false;
    }
  }
  return true;
}

// Only compare faces looking in the same direction. A crate may rest on a cart.
export function faceCheck<T>(label: (id: T) => string, minSeparation: number) {
  const groups = new Map<string, { owner: T; vertices: Vector3[] }[]>();
  const hits = new Set<string>();
  function add(owner: T, vertices: Vector3[]) {
    const [a, b, c] = vertices;
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (!normal.lengthSq()) return;
    const key = normal.toArray().map(n => Math.round(n * 1e4)).join(',');
    const group = groups.get(key) ?? [];
    const depth = normal.dot(a);
    for (const other of group) {
      if (other.owner === owner || Math.abs(depth - normal.dot(other.vertices[0])) > minSeparation) continue;
      if (overlap(vertices, other.vertices, normal)) hits.add(label(other.owner) + ' ↔ ' + label(owner) + ' normal ' + key);
    }
    group.push({ owner, vertices });
    groups.set(key, group);
  }
  return { add, results: () => [...hits] };
}

// Mirror the placement matrix in meshBatches, including beveled outlines and sloped tops.
export function sharedPlanes(boxes: readonly CubeArt[]) {
  const check = faceCheck<number>(String, .0001);
  for (const [i, box] of boxes.entries()) {
    const c = Math.cos(box.yaw ?? 0), s = Math.sin(box.yaw ?? 0);
    const ring = (height: number, scale: number) => solidOutline(box.shape).map(([x, z]) => new Vector3(
      box.x + scale * (c * box.w * x + s * box.d * z),
      box.y + height + scale * ((box.riseX ?? 0) * x + (box.riseZ ?? 0) * z),
      box.z + scale * (c * box.d * z - s * box.w * x),
    ));
    const bottom = ring(0, 1), top = ring(box.h, topScale(box.shape));
    check.add(i, bottom);
    check.add(i, [...top].reverse());
    for (let j = 0; j < top.length; j++) {
      const next = (j + 1) % top.length;
      check.add(i, [bottom[j], top[j], top[next], bottom[next]]);
    }
  }
  return check.results();
}
