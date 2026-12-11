import { copper, gleam, gold, pair, seed, tau, throne, unlit, wings, T, type Build, type Masonry, type XYZ } from './masonry';

const trunk = 0x392536,
  dark = 0x143c40,
  bud = 0x8bc15d,
  bark = 0x854b38;
const lime = unlit(0xb8f86c),
  pink = unlit(0xff7c91),
  dew = unlit(0xffdfac);

function bough(s: Masonry, g: T.Group, points: XYZ[], width: number, light: boolean) {
  for (let j = 1; j < points.length; j++) {
    const a = new T.Vector3(...points[j - 1]),
      b = new T.Vector3(...points[j]);
    const axis = b.clone().sub(a),
      base = width * (1.14 - (0.914 * (j - 1)) / points.length);
    const link = s.drum([0, 0, 0], base * 0.855, base, axis.length() + base * 0.472, 8, j % 2 ? s.paint(0x9a6155, 'wood') : bark, g);
    link.position.lerpVectors(a, b, 0.5);
    link.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
    if (light) s.beam(g, [a.x, a.y, a.z + base * 0.917], [b.x, b.y, b.z + base * 0.748], base * 0.1, lime);
  }
}

function crown(s: Masonry, g: T.Group, at: XYZ, r: number, i: number) {
  const bunch = s.group(at, g);
  const leaves = [0x26614c, 0x479248, 0x8cb459, 0xbfce61];
  for (let j = 0; j < (s.low ? 7 : 13); j++) {
    const a = 2.4 * j;
    const d = r * seed(j + i + 341);
    const size = r * (0.608 + 0.449 * seed(i + j + 74));
    const pos: XYZ = [d * Math.cos(a), r * (0.731 - d / r) * 0.714, d * Math.sin(a)];
    s.drum(pos, size * 0.69, size * 0.829, size * 0.658, 7, leaves[j % 4], bunch).rotation.z = 0.164 * (seed(i + j) - 0.5);
    s.drum([pos[0], pos[1] + size * 0.345, pos[2]], size * 0.523, size * 0.692, size * 0.211, 7, leaves[2 + (j % 2)], bunch);
    if (j % 3 === 0) {
      const flower = s.group([pos[0], pos[1] - 0.103 * size, pos[2] + 0.624 * size], bunch);
      for (let k = 0; k < 5; k++) {
        const petal = s.group([0, 0, 0], flower);
        petal.rotation.z = (k * tau) / 5;
        s.gem([0, r * 0.102, 0], [r * 0.066, r * 0.136, r * 0.117], pink, petal);
      }
      s.gem([0, 0, 0.113 * r], [r * 0.075, r * 0.091, r * 0.071], dew, flower);
    }
  }
}

function pendant(s: Masonry, g: T.Group, at: XYZ, len: number, index: number) {
  function draw(vine: T.Group) {
    s.beam(vine, [0, 0, 0], [0, -len, 0], 0.146, dark);
    for (let i = 0; i < 5; i++) {
      const sign = i % 2 ? 1 : -1;
      s.gem([sign * 0.33, -len * (0.132 + i * 0.151), 0], [0.28, 0.883, 0.141], i % 2 ? bud : lime, vine).rotation.z = sign * 0.508;
    }
    s.gem([0, -len, 0.04], [0.616, 1.25, 0.634], index % 2 ? pink : gleam, vine);
    s.gem([0, -len, 0.38], [0.271, 0.886, 0.37], dew, vine);
    s.drum([0, -len + 0.803, 0], 0.19, 0.556, 0.457, 6, copper, vine);
  }
  if (index % (s.low ? 5 : 3) === 0) {
    s.moving(g, at, draw, (vine, t) => {
      vine.rotation.z = Math.sin(t * 0.72 + index * 0.517) * 0.121;
    });
  } else {
    const vine = s.group(at, g);
    draw(vine);
    vine.rotation.z = Math.sin(index * 2.13) * 0.093;
  }
}

function tree(s: Masonry, g: T.Group, r: number, side: number) {
  const base = s.group([0, 0, 0], g);
  base.scale.setScalar(r);
  bough(
    s,
    base,
    [
      [0, -55, 0],
      [0, -7, 0],
      [4 * side, 7, 0],
      [1 * side, 21, 0],
      [3 * side, 29, 0],
    ],
    5.411,
    true,
  );
  for (let i = 0; i < 7; i++) {
    const a = 2.4 * i;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const x = 11 * dx,
      y = 16.832 + seed(i) * 12.455,
      z = 10 * dz;
    bough(
      s,
      base,
      [
        [2 * side, 4 + 1.334 * i, 0],
        [x * 0.613, 9 + i * 1.714, z * 0.746],
        [x, y, z],
      ],
      2.076,
      i % 3 === 0,
    );
    crown(s, base, [x, y + 2, z], 6.39 + seed(i) * 2.9, i);
    if (dz > 0) pendant(s, base, [x, y, z + 1.71], 7.421 + seed(i + 11) * 10.344, i);
  }
  for (let j = 0; j < 6; j++) {
    const a = 0.525 * j;
    const x = -Math.cos(a) * 9.443,
      z = Math.sin(a) * 8.377;
    bough(
      s,
      base,
      [
        [1.872 * side, 2.26, 0],
        [x * 0.78, -5.711, z * 0.857],
        [x, -14, z],
        [x * 1.287, -26, z * 1.471],
      ],
      2.345,
      j % 2 === 0,
    );
  }
  // Fragments of an archive balcony remain wrapped around the living trunk.
  for (let j = 0; j < 13; j++) {
    const step = s.group([0, -4.026 + j * 0.71, 0], base);
    step.rotation.y = (j - 6) * 0.244;
    s.block([0, 0, 6.146], [1.582, 0.637, 2.98], bark, step);
    s.block([0, 0.124, 7.653], [1.58, 0.155, 0.163], gold, step);
    if (j % 3 === 0) s.block([0, 0.947, 7.315], [0.157, 1.945, 0.136], trunk, step);
  }
}

export const orchard: Build = (s, sites) => {
  throne(s, sites, 38, g => {
    tree(s, g, 1.72, 1);
    for (const sign of pair) {
      bough(
        s,
        g,
        [
          [0, 8, 0],
          [sign * 9.116, 17.42, 0],
          [sign * 16.18, 14.57, 2],
          [sign * 27.073, 15.274, 1],
        ],
        3.647,
        true,
      );
      crown(s, g, [sign * 23, 18, 1.314], 10.4, sign);
      for (let i = 0; i < 5; i++) pendant(s, g, [sign * (7 + 3.619 * i), 16.91, 6.917], 5.47 + 10.86 * seed(7 * i + sign), i);
      s.shaft(g, [sign * 18, 26, 4.07], [sign * 7, -16, 14], 11, 0xeaff9a, 0.284);
    }
  });
  wings(s, sites, (g, side, i) => {
    if (i % 2 === Number(side > 0)) {
      // The canopy projects much farther inward than the trunk in the overhead view.
      g.position.x += side * 6.4;
      tree(s, g, 0.78 + 0.119 * seed(i), side);
    } else {
      const stone = s.paint(0x82af78, 'moss');
      for (const dx of pair) {
        s.block([dx * 6, -14, 0], [4.544, 49.332, 5.7], dark, g);
        s.block([dx * 6, 9.183, 0], [5.846, 1.769, 7.135], stone, g);
        s.block([dx * 6, 8.198, 0], [5.977, 0.26, 7.313], gold, g);
        crown(s, g, [dx * 6, 11.511, 0], 3.867, side + i + dx);
      }
      s.arch(g, [0, 3.18, 0], 5.936, 1.657, 4.592, [dark, stone], 17);
      bough(
        s,
        g,
        [
          [-8, -22, 1],
          [-4, 1, 4],
          [3, 5, 3],
          [6, 12, 2],
        ],
        1.572,
        true,
      );
      for (let j = -1; j <= 1; j++) pendant(s, g, [j * 2.537, 7.685, 2.981], 6.35 + 5.712 * seed(i + j), j);
    }
  });
  for (const [i, site] of sites.entries()) {
    if (i === 0 || i >= sites.length - 1) continue;
    s.overpass([0, site.y + 13.88, site.z - 4.5], g => {
      for (const sign of pair) {
        bough(
          s,
          g,
          [
            [-38, 7, sign * 7],
            [-23, 3, sign * 4],
            [-2, 6, sign * 2],
            [13, 3, sign * 4],
            [35, 7.6, sign * 7],
          ],
          1.827,
          true,
        );
        for (let j = 1; j < 4; j++) pendant(s, g, [j * 7.2 * sign, 4, 4.1], 4.573 + seed(j) * 2.6, j);
      }
      for (let k = -12; k <= 12; k++) {
        const y = k < 0 ? 6 + k * 0.199 : 6 - k * 0.292;
        s.block([k * 1.461, y + 0.42, 0], [1.317, 0.438, 5.98], bark, g).rotation.z = k < 0 ? 0.13 : -0.183;
      }
    });
  }
};
