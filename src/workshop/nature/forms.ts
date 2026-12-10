import * as T from 'three';

export const tau = Math.PI * 2;
export type Point = [number, number, number];
export type Paint = number | T.Material;
export const cycle = (value: number) => value - Math.floor(value);
export const seed = (i: number) => cycle(Math.sin(i * 98.534 + 17.11) * 18773);

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}

export function flat(color: number, opacity = 1) {
  return new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
}

export function mesh(parent: T.Object3D, geometry: T.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0) {
  const material = typeof paint === 'number' ? new T.MeshLambertMaterial({ color: paint }) : paint;
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

export function block(parent: T.Object3D, paint: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
  return mesh(parent, new T.BoxGeometry(w, h, d), paint, x, y, z);
}

// Faces keep their own vertices so a broad plane stays flat even on a rounded silhouette.
export class Facets {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];

  face(color: number, ...points: Point[]) {
    const c = new T.Color(color);
    for (let i = 2; i < points.length; i++) {
      for (const j of [0, i - 1, i]) {
        this.positions.push(...points[j]);
        this.colors.push(c.r, c.g, c.b);
        this.uv.push(j === 1 || j === 2 ? 1 : 0, j >= 2 ? 1 : 0);
      }
    }
  }

  build(parent: T.Object3D, material?: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const mat = material ?? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    return mesh(parent, geo, mat);
  }
}

// Horizontal rings of a cut-corner block. First coordinate is height, second is girth.
type Course = [number, number, number?, number?];
export function carve(parent: T.Object3D, paint: Paint, x: number, y: number, z: number, w: number, h: number, d: number,
  courses: Course[] = [[0, .9], [.22, 1], [.8, 1], [1, .84]], cut = .19) {
  const geo = new Facets();
  const k = .5 - cut;
  const outline = [[-k, .5], [k, .5], [.5, k], [.5, -k], [k, -.5], [-k, -.5], [-.5, -k], [-.5, k]];
  const levels = courses.map(([v, s, dx = 0, dz = 0]) =>
    outline.map(([a, b]): Point => [(a * s + dx) * w, v * h, (b * s + dz) * d]));
  for (let level = 1; level < levels.length; level++) {
    const lower = levels[level - 1], upper = levels[level];
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      geo.face(0xffffff, lower[i], lower[j], upper[j], upper[i]);
    }
  }
  geo.face(0xffffff, ...levels.at(-1)!);
  geo.face(0xffffff, ...levels[0].reverse());
  const obj = geo.build(parent, typeof paint === 'number' ? new T.MeshLambertMaterial({ color: paint }) : paint);
  if (paint instanceof T.MeshLambertMaterial && paint.map) {
    const { position, normal, uv } = obj.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const top = Math.abs(normal.getY(i)) > .8;
      const faceX = Math.abs(normal.getX(i)) > .72;
      // Project the swatch across contiguous facets, avoiding squashed bands along bevels.
      const u = (faceX ? position.getZ(i) : position.getX(i)) / w + .5;
      const v = top ? position.getZ(i) / d + .5 : (position.getY(i) + y) / w;
      uv.setXY(i, u, v);
    }
  }
  obj.position.set(x, y, z);
  return obj;
}

export function shade(parent: T.Object3D, x: number, z: number, w: number, d: number, y = .013) {
  const obj = mesh(parent, new T.CircleGeometry(1, 12), flat(0x522344, .18), x, y, z);
  obj.rotation.x = -Math.PI / 2;
  obj.scale.set(w / 2, d / 2, 1);
  return obj;
}

export function twinkle(parent: T.Object3D, color: number, x: number, y: number, z: number) {
  const shape = new T.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? .24 : 1;
    const a = i * Math.PI / 4;
    const u = Math.sin(a) * r * .72, v = Math.cos(a) * r;
    if (i === 0) shape.moveTo(u, v);
    else shape.lineTo(u, v);
  }
  const object = mesh(parent, new T.ShapeGeometry(shape), flat(color), x, y, z);
  object.rotation.y = .46;
  return object;
}

export function pool(parent: T.Object3D, x: number, z: number, size: number, ice = false) {
  const pond = group(parent, x, 0, z);
  pond.scale.set(size, 1, size);
  carve(pond, ice ? 0x6394c6 : 0x259b9d, 0, 0, 0, 3.84, .09, 3.38);
  carve(pond, ice ? 0x94d5ed : 0x33c7bc, 0, .075, 0, 3.68, .047, 3.23);
  carve(pond, ice ? 0x74b8e0 : 0x169daa, -.12, .11, -.12, 3.32, .022, 2.67);
  const glints = Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.4;
    return block(pond, flat(i % 3 ? 0xa7f3ee : 0xf5ffef), Math.cos(a) * (1.46 - seed(i) * .81), .136,
      Math.sin(a) * (1.34 - seed(i) * .63), .12 + .38 * seed(i + 8), .008, .036);
  });
  return (t: number) => glints.forEach((g, i) => {
    g.scale.x = .6 + .4 * Math.sin(t * 2 + i * 2.4);
    g.position.x = Math.cos(i * 2.4) * (1.46 - seed(i) * .81) + .067 * Math.sin(t + i);
  });
}
