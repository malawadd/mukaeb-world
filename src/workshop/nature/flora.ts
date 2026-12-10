import type { Group } from 'three';
import type { Study, StudioKit } from '../types';
import { block, carve, Facets, flat, group, pool, seed, shade, tau, type Point } from './forms';

// Fold each frond about its midrib, cutting the vanes into stepped pairs.
function frond(parent: Group, index: number, high: boolean) {
  const g = group(parent);
  g.rotation.y = index * tau / (high ? 6 : 8) + (high ? .28 : .04);
  const length = (high ? 1.47 : 1.98) + seed(index + 21) * .22;
  const lift = (high ? 2.34 : 1.78) + seed(index) * .32;
  const curve = (f: number, side: number): Point => {
    const spread = (.077 + .34 * Math.sin(Math.PI * f) ** .7) * (high ? .83 : 1);
    return [spread * side, lift * f * (1 - f) + (high ? .29 : -.69) * f - .16 * Math.abs(side),
      f * length + Math.abs(side) * .087];
  };
  const geo = new Facets();
  const palette = high ? [0x9ac939, 0x80b63a, 0xbcd843, 0x72b937] :
    (index % 2 ? [0x248752, 0x32a44a, 0x4ba13b, 0x449c31] : [0x147d54, 0x249754, 0x33973e, 0x309351]);
  for (let k = 0; k < 8; k++) {
    const a = k / 8, b = (k + 1) / 8;
    for (const side of [1, -1]) {
      const color = palette[(k % 2) + (side > 0 ? 2 : 0)];
      geo.face(color, curve(a, 0), curve(b, 0), curve(b, side * .51), curve(a, side * .51));
      geo.face(color, curve(a, side * .51), curve(b, side * .51),
        curve(b - .017, side * .99), curve(a + .014, side * .93));
    }
    geo.face(high ? 0xd1df59 : 0x80be43, curve(a, -.075), curve(b, -.075), curve(b, .075), curve(a, .075));
  }
  geo.build(g);
  return g;
}

function dates(parent: Group, x: number, y: number, z: number) {
  const bunch = group(parent, x, y, z);
  block(bunch, 0x97502c, 0, -.16 - y / 2, 0, .07, .32 - y, .07);
  for (let i = 0; i < 14; i++) {
    const r = i > 10 ? .073 : .148;
    carve(bunch, [0xe24e21, 0xff9123, 0xffb32b, 0xd74723][i % 4], Math.sin(i * 2.4) * r, -.35 - .024 * i,
      Math.cos(i * 2.4) * r, .155, .21, .154).rotation.z = -.29 * Math.sin(i * 2.4);
  }
  return bunch;
}

export function tuft(parent: Group, x: number, y: number, z: number, h: number, color = 0x629c38) {
  const g = group(parent, x, y, z);
  const blades = new Facets();
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = .12 + seed(i) * .5, v = .53 + seed(i + 9) * .46;
    const p = (f: number, side: number): Point => {
      const w = side * .077 * (1 - f * .69);
      return [(Math.cos(a) * r * f ** 1.5 + Math.sin(a) * w) * h, (v * f + .51 * f * (1 - f)) * h,
        (Math.sin(a) * r * f ** 1.5 - Math.cos(a) * w) * h];
    };
    const tint = i % 3 ? color : 0xaac744;
    blades.face(tint, p(0, -1), p(.59, -1), p(.59, 1), p(0, 1));
    blades.face(tint, p(.59, -1), p(1, -1), p(1, 1), p(.59, 1));
  }
  blades.build(g);
  return g;
}

export function palm(kit: StudioKit): Study {
  const g = group(kit.root);
  const water = pool(g, .78, .31, .56);
  shade(g, -.45, -.1, 2.24, 1.64);
  const bend = (v: number) => -.55 + .81 * v ** 1.72;
  for (let i = 0; i < 11; i++) {
    const w = .55 - .012 * i + (i > 8 ? .11 : 0);
    const trunk = carve(g, [0x864426, 0x9c542b, 0xac6232][i % 3], bend(i / 11), i * .229, -.21, w, .29, w,
      [[0, .92], [.7, .85, .08], [1, 1.04, .09]], .23);
    trunk.rotation.y = i * .24;
    const ring = carve(g, i % 2 ? 0xeb9a46 : 0xd68036, bend(i / 11), i * .229 + .202, -.21, w, .084, w,
      [[0, 1.02], [.72, 1.1], [1, .96]], .22);
    ring.rotation.y = i * .24;
  }
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    carve(g, 0x95502e, -.55 + .31 * Math.sin(a), 0, -.21 + .31 * Math.cos(a), .32, .32, .63,
      [[0, 1], [1, .42, 0, -.26]]).rotation.y = a;
  }
  const crown = group(g, .18, 2.47, -.21);
  carve(crown, 0x6b8d2a, 0, -.16, 0, .89, .51, .81);
  const fans = Array.from({ length: 14 }, (_, i) => frond(crown, i, i > 7));
  const bunches = [dates(crown, .56, -.26, .31), dates(crown, -.31, -.31, .59), dates(crown, -.33, -.16, -.38)];
  const plants = [tuft(g, -1.28, .01, -.08, .82), tuft(g, -.72, .01, .66, .57, 0x339d47), tuft(g, .15, .03, -1.25, .64)];
  for (const [x, z, r] of [[-.87, .94, .46], [-1.28, .53, .39], [.99, -.78, .55], [1.44, -.65, .32], [-1.47, -.77, .63]]) {
    carve(g, 0xc88b55, x, 0, z, r, r * .61, r * .88);
  }
  return { sample(p) {
    const t = p * tau;
    water(t);
    crown.rotation.z = .041 * Math.sin(t);
    fans.forEach((f, i) => { f.rotation.x = .06 * Math.sin(2 * t + i * 1.7) + .031 * Math.cos(t + i); });
    bunches.forEach((b, i) => { b.rotation.z = .165 * Math.sin(t * 2 + i); });
    plants.forEach((plant, i) => { plant.rotation.z = .088 * Math.cos(t * 2 + i); });
  } };
}

function dragonfly(g: Group) {
  const bug = group(g);
  for (let i = 0; i < 6; i++) block(bug, i % 2 ? 0x196899 : 0x17cacb, 0, .013 * i, -.12 * i, .085, .074, .118);
  carve(bug, 0x194063, 0, -.085, .03, .23, .21, .27);
  const wings: Group[] = [];
  for (const side of [-1, 1]) {
    block(bug, 0xaef4d7, side * .093, .053, .141, .087, .084, .078);
    const pair = group(bug);
    for (const s of [-1, 1]) {
      const wing = carve(pair, flat(s > 0 ? 0xc4fff9 : 0x65e6ed, .84), .335 * side, 0, s * .122 - .076, .612, .027, .156);
      wing.rotation.y = -.32 * side * s;
    }
    wings.push(pair);
  }
  return (t: number) => {
    bug.position.set(.16 + 1.14 * Math.sin(t), 2.51 + .22 * Math.sin(t * 2 + .4), .49 + .55 * Math.cos(t));
    bug.rotation.set(.03, .89 * Math.cos(t), -.18 * Math.sin(t));
    wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (.36 + .55 * Math.sin(t * 20)); });
  };
}

function lily(g: Group, x: number, z: number, size: number) {
  const flower = group(g, x, .13, z);
  flower.scale.setScalar(size);
  carve(flower, 0x399453, 0, 0, 0, .92, .047, .74, undefined, .28);
  for (let i = 0; i < 9; i++) {
    const petal = group(flower, 0, .11, 0);
    petal.rotation.y = i * 2.4;
    carve(petal, i < 5 ? 0xf04780 : 0xff94ae, 0, 0, .12, .18, .28, .158,
      [[0, .54], [.56, 1], [1, .32]]).rotation.x = i < 5 ? .73 : .28;
  }
  carve(flower, 0xffc929, 0, .29, 0, .21, .16, .21);
  return flower;
}

export function reeds(kit: StudioKit): Study {
  const g = group(kit.root);
  g.rotation.y = .29;
  const pond = pool(g, 0, 0, 1);
  const bug = dragonfly(g);
  const grass = [[-1.08, -.4, 1.85], [-.68, -.84, 2.3], [-.34, -.34, 1.67], [1.07, -.65, 1.57],
    [1.38, -.16, 1.26], [-1.46, .34, .91], [.76, -.81, 1.73], [-.84, .23, .94], [1.47, .41, .64]]
    .map(([x, z, h], i) => tuft(g, x, .1, z, h, [0x338a42, 0x318b60, 0x76be3a][i % 3]));
  const stems = [[-1.36, -.56, 2.22], [-.91, -.6, 2.81], [-.44, -.53, 2.45], [-.24, -.76, 1.99],
    [.81, -.75, 2.08], [1.25, -.36, 1.68], [1.52, -.61, 2.28], [-1.32, .28, 1.43]]
    .map(([x, z, h], i) => {
      const stem = group(g, x, .12, z);
      block(stem, 0x82a33a, 0, h * .5, 0, .052, h, .052);
      carve(stem, i % 2 ? 0x883623 : 0xa34724, 0, h - .47, 0, .178, .514, .172);
      carve(stem, 0xf69535, 0, h - .12, 0, .183, .125, .177);
      block(stem, 0xffd17d, 0, h + .052, 0, .048, .17, .048);
      return stem;
    });
  const blooms = [lily(g, -.43, .88, 1.03), lily(g, .67, .36, .91), lily(g, .62, 1.17, .64)];
  return { sample(p) {
    const t = p * tau;
    pond(t);
    bug(t);
    grass.forEach((plant, i) => { plant.rotation.z = .1 * Math.sin(t * 2 + i * 1.3); });
    stems.forEach((stem, i) => { stem.rotation.z = .097 * Math.cos(i * 2) + .052 * Math.sin(t * 2 + i * .58); });
    blooms.forEach((b, i) => { b.position.y = .13 + .012 * Math.sin(t * 2 + i); });
  } };
}
