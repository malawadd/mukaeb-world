import * as T from 'three';
import { Studio, seed, tau, unlit, type Paint, type XYZ } from '../../../workshop/elements/studio';
import { surfaceMap } from '../../../workshop/materials';
import { halo } from '../../../workshop/hands/forms';

export type Site = { x: number; z: number; y: number; w: number; d: number };
export type Build = (s: Masonry, sites: Site[]) => void;
export type { XYZ, Paint };
export { seed, tau, unlit, T };
export const pair = [-1, 1];
export const gold = 0xe4a654,
  copper = 0xa46a42,
  midnight = 0x152032;
export const gleam = unlit(0xffda82),
  salt = unlit(0xfff8d8);
const up = new T.Vector3(0, 1, 0);

export class Masonry extends Studio {
  readonly animate: ((t: number) => void)[] = [];
  readonly regions: { root: T.Group; z: number; roof: boolean }[] = [];

  constructor(low: boolean) {
    const tiles = new Map<string, T.Texture>();
    super({
      root: new T.Group(),
      low,
      texture(id) {
        if (!tiles.has(id)) tiles.set(id, surfaceMap(id));
        return tiles.get(id)!;
      },
    });
    this.kit.root.name = 'monuments';
  }

  get low() {
    return this.kit.low;
  }

  // Each precinct can be culled independently once the camera has passed it.
  precinct(at: XYZ, build: (group: T.Group) => void, yaw = 0, roof = false) {
    const first = this.kit.root.children.length;
    const g = this.group(at, this.kit.root);
    g.rotation.y = yaw;
    build(g);
    this.batch(g);
    for (const child of g.children) {
      if (!(child instanceof T.Mesh) || !(child.material instanceof T.MeshStandardMaterial)) continue;
      const { position, color, normal, uv } = child.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        const shade = 0.52 + 0.48 * T.MathUtils.smoothstep(y, -36, 12);
        const soot = 0.91 + 0.09 * Math.sin(x * 1.73 + y * 0.57 + z * 3.51);
        color.setXYZ(i, color.getX(i) * shade * soot, color.getY(i) * shade * soot, color.getZ(i) * (0.29 + 0.71 * shade));
        // Project the workshop pigments at architectural scale, even on tapered walls.
        if (child.material.map) {
          const u = Math.abs(normal.getX(i)) > 0.65 ? z : x;
          const v = Math.abs(normal.getY(i)) > 0.7 ? z : y;
          uv.setXY(i, u / 7.6, v / 7.6);
        }
      }
    }
    const region = new T.Group();
    for (const child of this.kit.root.children.slice(first)) region.add(child);
    this.kit.root.add(region);
    this.regions.push({ root: region, z: at[2], roof });
  }

  overpass(at: XYZ, build: (group: T.Group) => void) {
    this.precinct(at, build, 0, true);
  }

  // Pull out an animated assembly before the surrounding masonry is baked.
  moving(parent: T.Group, pos: XYZ, build: (part: T.Group) => void, sample: (part: T.Group, t: number) => void) {
    const mount = this.group(pos, parent);
    mount.updateWorldMatrix(true, false);
    this.kit.root.attach(mount);
    const part = this.group([0, 0, 0], mount);
    build(part);
    this.batch(part);
    this.animate.push(t => sample(part, t));
    return part;
  }

  beam(g: T.Group, p: XYZ, q: XYZ, width: number, paint: Paint, depth = width) {
    const a = new T.Vector3(...p),
      b = new T.Vector3(...q);
    const v = b.clone().sub(a);
    const span = this.block([0, 0, 0], [width, v.length() + width * 0.11, depth], paint, g);
    span.position.lerpVectors(a, b, 0.5);
    span.quaternion.setFromUnitVectors(up, v.normalize());
    return span;
  }

  tether(g: T.Group, p: XYZ, q: XYZ, sag: number, width: number, paint: Paint) {
    let prev = p;
    const n = this.low ? 6 : 11;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const point: XYZ = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t), p[2] + (q[2] - p[2]) * t];
      this.beam(g, prev, point, width, paint);
      prev = point;
    }
  }

  // Stone or metal voussoirs in the local XY plane. Missing stones leave real openings.
  arch(g: T.Group, at: XYZ, r: number, width: number, depth: number, paints: Paint[], n = 19, start = 0, angle = Math.PI, gap = 0.024) {
    const a = this.group(at, g);
    for (let i = 0; i < n; i++) {
      const t = start + (angle * (i + 0.5)) / n;
      const paint = paints[i % paints.length];
      const wedge = this.block(
        [r * Math.cos(t), r * Math.sin(t), 0],
        [width, 2 * (r + width * 0.34) * Math.tan(angle / (2 * n)) * (1 - gap), depth],
        paint,
        a,
      );
      wedge.rotation.z = t;
    }
    return a;
  }

  hoop(parent: T.Group, at: XYZ, r: number, thick: number, paint: Paint, arc = tau) {
    return this.mesh(new T.TorusGeometry(r, thick, 5, this.low ? 32 : 58, arc), paint, at, parent);
  }

  glow(g: T.Group, at: XYZ, r: number, color: string, opacity = 0.52) {
    if (this.low) return;
    const p = g.localToWorld(new T.Vector3(...at));
    const sprite = halo(this.kit.root, [p.x, p.y, p.z], r, color);
    sprite.material.opacity = opacity;
  }

  // Soft light widens as it leaves an opening. The falloff lives on the vertices.
  shaft(parent: T.Group, start: XYZ, end: XYZ, radius: number, color: number, opacity = 0.2) {
    if (this.low) return;
    const a = parent.localToWorld(new T.Vector3(...start));
    const b = parent.localToWorld(new T.Vector3(...end));
    const axis = a.clone().sub(b);
    const geo = new T.CylinderGeometry(0.15 * radius, radius, axis.length(), 12, 1, true);
    const n = geo.attributes.position;
    const rgba = new T.Float32BufferAttribute(new Float32Array(n.count * 4), 4);
    for (let i = 0; i < n.count; i++) rgba.setXYZW(i, 1, 1, 1, n.getY(i) > 0 ? opacity : 0);
    geo.setAttribute('color', rgba);
    const mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        color,
        blending: T.AdditiveBlending,
      }),
    );
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.quaternion.setFromUnitVectors(up, axis.normalize());
    this.kit.root.add(mesh);
  }
}

// Keep the bridge side of every room open, even along a zigzagging route.
export function wings(s: Masonry, sites: Site[], build: (g: T.Group, side: number, index: number, site: Site) => void) {
  sites.forEach((site, index) => {
    for (const side of pair) {
      const next = sites[index + 1] ?? site;
      const x = side * Math.max(32.5, site.x * side + Math.max(23, site.w / 2 + 5) + 8.5 + Math.max(0, side * (next.x - site.x) * 0.45));
      const z = site.z - site.d * 0.38 - (index % 2 === Number(side > 0) ? 1.4 : 7.5);
      s.precinct([x, site.y, z], g => build(g, side, index, site), -0.66 * side);
    }
  });
}

export function throne(s: Masonry, sites: Site[], distance: number, build: (g: T.Group) => void) {
  const seat = sites.at(-1)!;
  s.precinct([seat.x, seat.y, seat.z - Math.max(20, seat.d / 2) - distance], build);
}
