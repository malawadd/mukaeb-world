import * as T from 'three';
import type { StudioKit, Study } from '../types';
import { block, carve, cycle, Facets, flat, group, mesh, pool, seed, shade, tau, twinkle } from './forms';

function cumulus(parent: T.Group, storm: boolean) {
  const p = storm ? [0x393966, 0x4f5488, 0x656ca6, 0x828bc2, 0xa6bde4] :
    [0x78b5d2, 0xa0d6ec, 0xc5e1ec, 0xe2f2ff, 0xfffbeb];
  const g = group(parent);
  // Offsetting the shoulders of each tower leaves a stair-step contour along its crown.
  function puff(x: number, y: number, z: number, w: number, h: number, d: number, tone: number) {
    carve(g, p[tone], x, y, z, w, h, d, [[0, .78], [.18, 1], [.65, 1], [.83, .89], [1, .58]], .24);
  }
  puff(0, -.18, 0, 3.85, .59, 1.81, 0);
  puff(-.2, -.035, .08, 3.97, .56, 1.64, 1);
  puff(-1.29, .09, .05, 1.32, .82, 1.23, 3);
  puff(.98, .045, -.03, 1.63, 1.03, 1.44, 3);
  puff(.03, .08, -.24, 1.86, 1.45, 1.54, 4);
  puff(-.76, .17, -.15, 1.36, 1.01, 1.36, 4);
  puff(1.61, .048, -.06, 1.06, .65, 1.17, 2);
  puff(-.44, .038, .54, 1.62, .96, 1.08, 3);
  puff(.61, .043, .69, 1.29, .69, .88, 2);
  puff(.18, .03, 1.05, 1.08, .45, .47, 1);
  puff(-1.21, .038, .79, 1.13, .49, .57, 2);
  puff(1.27, -.14, .58, .75, .38, .48, 1);
  return g;
}

function sun(parent: T.Group) {
  const sun = group(parent, -1.19, 2.65, -.56);
  sun.rotation.x = -.18;
  for (const [r, h, c] of [[.72, 0, 0xee7d3c], [.66, .08, 0xffbb32], [.56, .13, 0xffe071]]) {
    const disk = mesh(sun, new T.CylinderGeometry(r, r, .15, 12), flat(c), 0, 0, h);
    disk.rotation.x = Math.PI / 2;
  }
  const rays = group(sun);
  for (let i = 0; i < 12; i++) {
    const spoke = group(rays);
    spoke.rotation.z = i * tau / 12;
    block(spoke, flat(i % 2 ? 0xffe579 : 0xffb239), 0, .936, 0, .1, i % 2 ? .19 : .31, .095);
  }
  return rays;
}

function shafts(parent: T.Group) {
  return [-1.31, -.8, -.53, .53, 1.15].map((x, i) => {
    const w = i % 2 ? .105 : .25;
    const f = new Facets();
    f.face(0xffffff, [-w, 0, 0], [w, 0, 0], [.83 + w * .5, 1.86, 0], [.83 - w * .5, 1.86, 0]);
    const shaft = f.build(parent, flat(0xffed99, .24));
    shaft.position.set(x - .48, .11, seed(i) * .6);
    return shaft;
  });
}

function dunes(parent: T.Group) {
  const hills = [[-1.05, -.59, 1.98, .57, 1.49], [.35, -.74, 1.94, .84, 1.48],
    [1.28, -.12, 1.49, .48, 1.47], [-.41, .14, 2.48, .37, 1.38], [-1.29, .81, 1.23, .2, .78]];
  hills.forEach(([x, z, w, h, d], i) => {
    const base = carve(parent, i % 2 ? 0xd77a39 : 0xea9643, x, 0, z, w, h, d,
      [[0, 1], [.72, .66, .1], [1, .4, .15]], .24);
    const top = carve(parent, i % 2 ? 0xffc164 : 0xffcf78, x + w * .094, h * .7, z, w * .71, h * .48, d * .69,
      [[0, 1], [.61, .72, .09], [1, .23, .19]], .24);
    top.rotation.y = base.rotation.y = (seed(i) - .5) * .43;
  });
  for (let i = 0; i < 9; i++) {
    const s = .09 + .24 * seed(i + 7);
    carve(parent, i % 2 ? 0xb5633c : 0xf3ac53, -1.28 + seed(i) * 2.81, 0, .88 + seed(i + 4) * .72, s, .53 * s, .8 * s);
  }
}

function lightning(parent: T.Group) {
  const bolt = group(parent, .18, .2, .9);
  const shape = new T.Shape();
  shape.moveTo(-.07, 1.83);
  for (const [x, y] of [[.35, 1.83], [.06, 1.08], [.38, 1.08], [-.28, 0], [-.055, .815], [-.41, .815]]) shape.lineTo(x, y);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, { depth: .081, bevelThickness: .027, bevelSize: .026, bevelSegments: 1 });
  mesh(bolt, geo, flat(0xffb93a));
  mesh(bolt, new T.ShapeGeometry(shape), flat(0xfff6a2), 0, 0, .111);
  const glow = mesh(bolt, new T.ShapeGeometry(shape), flat(0xffcd53, .22), 0, -.15, -.012);
  glow.scale.set(1.65, 1.18, 1);
  return bolt;
}

function shower(kit: StudioKit, g: T.Group) {
  const pond = pool(g, 0, .02, .85);
  const bolt = lightning(g);
  const rain = Array.from({ length: kit.low ? 30 : 53 }, (_, i) => {
    const x = (seed(i + 8) - .5) * 3.18;
    const z = (seed(i + 17) - .5) * 1.57;
    const drop = block(g, flat(i % 3 ? 0x6acaff : 0xd4f9ff, .82), x, 0, z, .026, .13 + seed(i) * .21, .026);
    drop.rotation.z = -.184;
    const splash = i % 3 === 0 ? mesh(g, new T.RingGeometry(.83, 1, 8), flat(0xc7f9ff, .7), x - .171, .146, z) : null;
    if (splash) splash.rotation.x = -Math.PI / 2;
    return (p: number) => {
      const f = cycle(p * (i % 2 ? 6 : 7) + seed(81 + i));
      drop.position.y = .184 + 1.82 * (1 - f);
      drop.position.x = x + .34 * (.5 - f);
      drop.scale.y = Math.min(1, 10 * (1 - f));
      if (splash) {
        splash.scale.setScalar(.04 + f * .19);
        splash.material.opacity = .84 * (1 - f) ** 2;
      }
    };
  });
  return (p: number) => {
    pond(p * tau);
    rain.forEach(f => f(p));
    const pulse = (.5 + .5 * Math.cos(tau * p * 2)) ** 3;
    bolt.scale.set(.8 + .25 * pulse, .92 + .08 * pulse, 1);
    bolt.rotation.y = .22 * Math.sin(tau * p);
  };
}

export function weather(kit: StudioKit, storm: boolean): Study {
  const g = group(kit.root);
  g.rotation.y = .38;
  const main = cumulus(g, storm);
  const wisp = group(g);
  const mist = storm ? [0x515887, 0x828bc2] : [0x9fcee6, 0xe0f4fc];
  carve(wisp, mist[0], 0, 0, 0, 1.28, .194, .55);
  carve(wisp, mist[1], -.13, .063, -.026, .72, .29, .47);
  carve(wisp, mist[1], .26, .071, .047, .6, .18, .48);
  carve(wisp, mist[0], -.67, .026, .109, .36, .104, .27);
  const shadeCloud = shade(g, .18, .23, 3.34, 1.61);
  const rain = storm ? shower(kit, g) : null;
  const rays = storm ? null : sun(g);
  const light = storm ? [] : shafts(g);
  if (!storm) dunes(g);
  const stars = Array.from({ length: storm ? 0 : 12 }, (_, i) =>
    twinkle(g, i % 2 ? 0xffef9d : 0xfffdee, seed(i + 13) * 3.42 - 1.71, .54 + 1.06 * seed(i), seed(i + 12) + .29));
  return { sample(p) {
    const t = p * tau;
    main.position.set((storm ? 0 : .21) + .12 * Math.sin(t), (storm ? 2.1 : 1.86) + .055 * Math.cos(t), 0);
    wisp.position.set((storm ? -1.44 : 1.34) + .24 * Math.sin(t + .2), (storm ? 1.77 : 1.36) + .08 * Math.sin(t), .9);
    shadeCloud.position.x = main.position.x;
    if (rays) rays.rotation.z = .25 * Math.sin(t);
    light.forEach((beam, i) => { beam.material.opacity = .21 + .09 * Math.sin(t + i); });
    stars.forEach((s, i) => { s.scale.setScalar(.012 + .068 * (.5 + .5 * Math.cos(2 * t + i * 7.8)) ** 2); });
    rain?.(p);
  } };
}

export { dunes };
