import type { StudioKit, Study } from '../types';
import { block, carve, cycle, Facets, flat, group, seed, tau, type Point } from './forms';
import { dunes } from './weather';

export function dust(kit: StudioKit): Study {
  const g = group(kit.root);
  g.rotation.y = .35;
  dunes(g);
  const funnel = group(g, -.29, 0, 0);
  const ribbons = Array.from({ length: 14 }, (_, i) => {
    const y = .39 + i * .19;
    const r = .31 + i * .093;
    const width = i % 3 ? .29 : .39;
    const curve = (f: number, side: number): Point => {
      const a = f * tau * .85;
      const s = Math.sin(f * Math.PI) ** .71;
      const radius = r + f * .246 + side * width * .47 * s;
      return [Math.sin(a) * radius, f * .6 + side * width * s, Math.cos(a) * radius];
    };
    const ribbon = new Facets();
    const edge = new Facets();
    for (let j = 0; j < 28; j++) {
      const a = j / 28, b = (j + 1) / 28;
      ribbon.face(0xffffff, curve(a, -.53), curve(b, -.53), curve(b, .44), curve(a, .44));
      edge.face(0xffffff, curve(a, .44), curve(b, .44), curve(b, .62), curve(a, .62));
    }
    const layer = group(funnel, 0, y, 0);
    ribbon.build(layer, flat([0xde6d32, 0xffb946, 0xef9230][i % 3], .66));
    edge.build(layer, flat(0xffe28a, .92));
    return layer;
  });
  const grit = Array.from({ length: kit.low ? 45 : 83 }, (_, i) => {
    const s = .035 + .09 * seed(i);
    return block(funnel, [0xba4d27, 0xffc045, 0xffdf8a, 0xd87532][i % 4], 0, 0, 0, s * 1.6, s, s);
  });
  const sign = group(g, 1.42, 0, .74);
  sign.rotation.z = -.14;
  block(sign, 0x66372f, 0, .85, 0, .092, 1.7, .092);
  for (const h of [.32, .42, 1.23, 1.53, 1.67]) block(sign, 0xffc366, 0, h, 0, .115, .066, .115);
  carve(g, 0xab5030, 1.42, 0, .74, .68, .31, .6);
  const flag = Array.from({ length: 10 }, (_, i) => {
    const h = .33 * (1 - i / 12);
    return block(sign, i === 2 || i === 3 ? 0xffd78d : 0xdf2842, -.048 - i * .104, 1.39, 0, .116, h, .049);
  });
  return { sample(p) {
    const t = tau * p;
    ribbons.forEach((r, i) => {
      r.rotation.y = 2 * t + i * 2.59;
      r.position.x = .21 * Math.sin(t + i * .38);
      r.scale.setScalar(1 + .047 * Math.sin(t * 2 + i * .48));
    });
    grit.forEach((grain, i) => {
      const f = cycle(p + seed(i + 22));
      const a = t * (2 + i % 2) + i * 2.94;
      const r = .43 + 1.21 * f + seed(i + 19) * .38;
      grain.position.set(Math.sin(a) * r, .34 + 3.08 * f, Math.cos(a) * r);
      grain.rotation.set(a, a + .46, a * 2);
      grain.scale.setScalar(Math.sin(f * Math.PI) ** .54);
    });
    flag.forEach((strip, i) => {
      strip.position.y = 1.39 + .006 * i * Math.sin(4 * t - i * .68);
      strip.position.z = .012 * i * Math.sin(3 * t - i * .63);
      strip.rotation.y = -.063 * i * Math.cos(3 * t - i * .63);
    });
  } };
}
