import * as T from 'three';
import type { StudioKit, Study } from '../types';
import { block, carve, cycle, Facets, flat, group, mesh, pool, seed, shade, tau, twinkle, type Point } from './forms';
import { tuft } from './flora';

function hoodoo(g: T.Group, map: T.Texture, x: number, z: number, w: number, h: number) {
  const spire = group(g, x, 0, z);
  spire.scale.set(w, h, w * .86);
  shade(spire, -.04, 0, 1.24, 1.3);
  const strata = [
    [0, .15, 1.05, 0, 0x903e32], [.137, .23, .91, -.025, 0xb44f32], [.218, .32, .84, 0, 0xf28b43],
    [.31, .37, .76, .024, 0xffb957], [.36, .53, .73, .026, 0xc25131], [.512, .58, .72, .062, 0x9b3b2e],
    [.568, .72, .64, .057, 0xd36434], [.704, .77, .71, .034, 0xe58942], [.75, .81, .82, .04, 0x923f35],
    [.8, .938, 1, .018, 0xe07138], [.92, .968, 1.015, .016, 0xf9a34c], [.96, 1, .94, .008, 0xffc875],
  ];
  strata.forEach(([y, top, breadth, offset, paint], i) => {
    const clay = i % 3 === 1 || i === 9
      ? new T.MeshLambertMaterial({ map, color: i === 9 ? 0xffaf9e : 0xe69380 }) : paint;
    const layer = carve(spire, clay, offset, y, 0, breadth, top - y, breadth,
      [[0, .96], [.21, 1], [.77, .985, -.015], [1, .916, -.017]], .16 + .07 * seed(i));
    layer.rotation.y = (seed(i + 31) - .38) * .16;
    if (i % 3 === 1 || i === 9) {
      for (let j = 0; j < 3; j++) {
        const px = offset + (seed(i * 4 + j) - .5) * breadth * .44;
        block(spire, j === 2 ? 0xf98a40 : 0x9a402e, px, y + (top - y) * (.3 + j * .18), breadth * .488,
          .047 + .097 * seed(i + j), .012, .046);
      }
    }
  });
  return spire;
}

export function rocks(kit: StudioKit): Study {
  const g = group(kit.root);
  g.rotation.y = .22;
  const map = kit.texture('sandstone');
  hoodoo(g, map, -.55, -.45, 1.79, 3.14).rotation.y = -.23;
  hoodoo(g, map, .98, -.46, 1.21, 1.96).rotation.y = .15;
  hoodoo(g, map, -1.31, .53, .96, .93).rotation.y = -.36;
  for (let i = 0; i < 14; i++) {
    const a = i * 2.34, s = .18 + .48 * seed(i + 7);
    const x = Math.cos(a) * 1.65, z = Math.sin(a) * 1.38;
    carve(g, [0xab4330, 0xda6a3d, 0xf09440][i % 3], x, 0, z, s, s * .76, s * .92).rotation.y = a;
  }
  tuft(g, -1.61, 0, .98, .54);
  tuft(g, .75, 0, 1.22, .62);
  tuft(g, 1.5, 0, .72, .43);
  const chips = Array.from({ length: 6 }, (_, i) => {
    const s = .13 + seed(i) * .16;
    const chip = carve(g, [0xc75b2e, 0xa1452c, 0xf59740][i % 3], 0, 0, 0, s, s * .92, s * .91);
    const spot = shade(g, 0, 0, s * 1.4, s);
    return (phase: number) => {
      const f = cycle(phase + seed(11 + i));
      const x = -.45 + seed(i + 9) * 1.23 + .39 * f;
      const z = .36 + 1.18 * f;
      const drop = f < .55 ? 2.68 * (1 - (f / .55) ** 2) : .47 * (1 - f) * Math.abs(Math.sin((f - .55) / .225 * Math.PI));
      const scale = Math.min(1, f * 16, (1 - f) * 8);
      chip.position.set(x, drop + s * .62, z);
      chip.rotation.set(f * 17, i + f * 11, f * 16);
      chip.scale.setScalar(scale);
      spot.position.set(x, .012, z);
      spot.material.opacity = scale * .26 / (1 + drop);
    };
  });
  return { sample(p) { chips.forEach(move => move(p)); } };
}

function quartz(g: T.Group, x: number, z: number, h: number, r: number, angle: number, hue: number) {
  const geo = new Facets();
  const palette = [
    [0x212877, 0x3840b4, 0x347df2, 0x30d1ee, 0xa2fffd, 0xf2ffff],
    [0x372378, 0x603cc2, 0x9255ee, 0xcc8aff, 0xf1cfff, 0xfffaff],
    [0x054c7c, 0x086b99, 0x039eac, 0x0cf3cc, 0x94ffef, 0xf4fff4],
  ][hue];
  const point = (i: number, y: number, s = 1): Point => {
    const a = i * tau / 6 + .28;
    return [Math.sin(a) * s * r, y * h, Math.cos(a) * s * r];
  };
  const tip: Point = [.19 * r, h, -.12 * r];
  for (let i = 0; i < 6; i++) {
    const j = i + 1, n = i % 3;
    const height = (k: number) => .71 + .075 * Math.cos(k * tau / 3);
    const a = point(i, height(i)), b = point(j, height(j));
    const c = point(i, .29 + .16 * (i % 2)), d = point(j, .29 + .16 * (j % 2));
    geo.face(palette[n], point(i, 0, .72), point(j, 0, .72), d, c);
    geo.face(palette[n + 1], c, d, a);
    const seam = (f: number): Point => a.map((v, k) => v + (b[k] - v) * f) as Point;
    geo.face(palette[n + 2], a, d, b);
    geo.face(palette[4 - n], seam(.049), b, tip);
    geo.face(palette[5], a, seam(.049), tip);
  }
  const prism = geo.build(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  prism.position.set(x, .19, z);
  prism.rotation.z = angle;
  prism.rotation.x = .098 * Math.sin(x * 21);
}

export function crystals(kit: StudioKit): Study {
  const g = group(kit.root);
  g.rotation.y = .25;
  shade(g, 0, .01, 3.82, 2.98);
  carve(g, 0x282553, 0, 0, -.03, 3.47, .39, 2.62);
  carve(g, new T.MeshLambertMaterial({ map: kit.texture('crystal') }), 0, .29, 0, 3.19, .21, 2.21);
  const gems = [
    [-.34, -.38, 3.23, .66, .12, 0], [.58, -.39, 2.63, .55, -.26, 1], [-.95, -.05, 1.84, .44, .48, 2],
    [.046, .47, 1.94, .47, -.1, 2], [-.74, .44, 1.24, .37, .29, 1], [.86, .33, 1.5, .43, -.51, 0],
    [-.28, .87, .87, .31, .3, 0], [.68, .86, .74, .28, -.39, 1],
  ];
  for (const [x, z, h, r, angle, hue] of gems) quartz(g, x, z, h, r, angle, hue);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, s = .17 + .34 * seed(i);
    carve(g, [0x3a367c, 0x372961, 0x8752bc][i % 3], 1.48 * Math.cos(a), 0, 1.07 * Math.sin(a), s, s * .84, s);
  }
  const glints = Array.from({ length: 15 }, (_, i) => twinkle(g, i % 3 ? 0xfffad9 : 0x87ffff, 0, 0, 0));
  return { sample(p) {
    glints.forEach((star, i) => {
      const a = i * 2.4 + p * tau, h = seed(i + 17), r = 2.08 - .75 * h;
      star.position.set(Math.sin(a) * r, .36 + h * 2.88 + .24 * Math.sin(2 * a), Math.cos(a) * r * .8);
      star.scale.setScalar(.034 + .132 * (.5 + .5 * Math.sin(3 * a + i)) ** 3);
    });
  } };
}

export function ice(kit: StudioKit): Study {
  const g = group(kit.root);
  g.rotation.y = .28;
  const lake = pool(g, 0, 0, 1, true);
  const map = kit.texture('ice');
  const ledges = [[-.59, -.65, 1.78, 1.57, 2.87], [.86, -.68, 1.34, 1.38, 2.02], [-1.22, .19, 1.02, 1.07, 1.35],
    [.13, .16, 1.34, 1.14, .94], [1.23, .48, .93, .87, .58]];
  ledges.forEach(([x, z, w, d, h], i) => {
    const shelf = group(g, x, .11, z);
    shelf.rotation.y = (seed(i) - .5) * .38;
    const colors = [0x4699d4, 0x65baf5, 0x81eaff, 0xc3fbff];
    for (let j = 0; j < 4; j++) {
      const blue = new T.MeshLambertMaterial({ map, color: colors[j], emissive: colors[j], emissiveIntensity: .36 });
      carve(shelf, blue, 0, h * j * .25, 0, w, h * .269, d,
        [[0, 1 - j * .017], [1, .99 - j * .017]], .16);
    }
    carve(shelf, 0xb0efff, 0, h - .085, 0, w + .103, .177, d + .113);
    carve(shelf, 0xf6fdff, 0, h + .024, 0, w + .18, .195, d + .197);
    for (let j = 0; j < 6; j++) {
      const len = .14 + seed(i * 6 + j) * .47;
      mesh(shelf, new T.ConeGeometry(.071, len, 4), j % 2 ? 0xe7fcff : 0x95e8ff,
        w * (j - 2.5) * .118, h - len * .5 + .064, d * .51).rotation.z = Math.PI;
    }
  });
  for (const [x, z, w] of [[-.44, 1.08, .79], [-1.29, .95, .56], [.36, 1.25, .51], [.9, 1.05, .27]]) {
    carve(g, 0x54b7e2, x, .13, z, w, .11, w * .78);
    carve(g, 0xdcfcff, x, .2, z, w * .97, .102, w * .76);
  }
  const snow = Array.from({ length: kit.low ? 30 : 58 }, (_, i) => {
    const s = .027 + .049 * seed(i);
    return i % 6 ? block(g, flat(0xe9fcff), 0, 0, 0, s, s, s) : twinkle(g, 0xffffff, 0, 0, 0);
  });
  return { sample(p) {
    lake(tau * p);
    snow.forEach((s, i) => {
      const f = cycle(p + seed(i + 13)), a = tau * p + i;
      s.position.set((seed(12 + i) - .5) * 3.79 + .21 * Math.sin(a), .142 + 3.65 * (1 - f), (seed(i + 41) - .5) * 3.39);
      s.rotation.z = a * 2;
      s.scale.setScalar((i % 6 ? 1 : .123) * Math.min(1, f * 9, (1 - f) * 7));
    });
  } };
}
