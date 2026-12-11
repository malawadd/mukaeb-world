import { copper, gleam, gold, pair, seed, tau, throne, wings, type Build, type Masonry, type T } from './masonry';

const slate = 0x233c57,
  turquoise = 0x166675,
  enamel = 0x4fa7ae;
const chalk = 0xead6ae,
  moss = 0x708a85,
  shade = 0x9c7b65;

function belfry(s: Masonry, g: T.Group, x: number, base: number, top: number, w: number) {
  const tower = s.group([x, base, 0], g),
    h = top - base;
  const stone = s.paint(0xdab58c, 'marble');
  s.block([0, h * 0.5, 0], [w, h, w], stone, tower);
  for (const side of pair) {
    s.block([side * w * 0.43, h * 0.5, w * 0.48], [w * 0.175, h, w * 0.195], shade, tower);
    s.block([side * w * 0.43, h * 0.5, w * 0.557], [w * 0.082, h, w * 0.084], chalk, tower);
    s.block([side * w * 0.515, h * 0.43, 0.04], [w * 0.132, h * 0.945, w * 0.48], moss, tower);
  }
  for (let y = h - 6; y > 0; y -= 9.2) {
    s.block([0, y - 2.6, 0], [w * 1.126, 0.63, w * 1.167], turquoise, tower);
    s.block([0, y - 2.24, 0], [w * 1.14, 0.162, w * 1.193], gold, tower);
    for (const col of [-1, 0, 1]) {
      const win = s.group([w * 0.207 * col, y, w * 0.508], tower);
      s.block([0, 0.51, 0], [w * 0.147, 4.443, 0.125], slate, win);
      s.gem([0, 2.688, 0], [0.077 * w, 1.14, 0.131], slate, win);
      if (seed(y + col + x) > 0.275) {
        s.block([0, 0.51, 0.072], [w * 0.052, 3.77, 0.082], gleam, win);
        s.gem([0, 2.486, 0.088], [w * 0.056, 0.497, 0.088], gleam, win);
      }
    }
  }
  for (const [y, rise, scale, color] of [
    [-0.71, 0.52, 1.139, moss],
    [-0.223, 0.544, 1.212, slate],
    [0.116, 0.232, 1.225, gold],
  ]) {
    s.block([0, h + y, 0], [w * scale, rise, w * scale], color, tower);
  }
  s.drum([0, h + w * 0.408, 0], w * 0.397, w * 0.86, w * 0.811, 4, turquoise, tower).rotation.y = Math.PI / 4;
  s.drum([0, h + w * 1.47, 0], 0.049, w * 0.483, w * 1.41, 8, enamel, tower);
  s.gem([0, h + w * 2.21, 0], [0.32, 1.439, 0.32], gleam, tower);
}

function bell(s: Masonry, g: T.Group, x: number, y: number, z: number, scale: number) {
  s.moving(
    g,
    [x, y, z],
    b => {
      b.scale.setScalar(scale);
      s.hoop(b, [0, -0.634, 0], 0.599, 0.147, copper);
      const courses = [
        [1.11, 1.58, 0.33, 0.94, gold],
        [1.58, 1.74, 0.956, 0.979, slate],
        [1.74, 2.853, 0.935, 1.031, copper],
        [2.853, 3.281, 1.031, 1.204, gold],
        [3.281, 3.694, 1.218, 1.561, copper],
        [3.694, 3.954, 1.617, 1.632, gold],
        [3.954, 4.061, 1.611, 1.607, gleam],
        [4.061, 4.142, 1.571, 1.483, slate],
      ] as const;
      for (const [a, d, top, bottom, col] of courses) s.drum([0, -(a + d) / 2, 0], top, bottom, d - a, 16, col, b);
      for (let k = 0; k < 12; k++) {
        const mount = s.group([0, 0, 0], b);
        mount.rotation.y = (k * tau) / 12;
        s.gem([0, -2.29, 1], [0.17, 0.482, 0.111], k % 2 ? turquoise : gold, mount);
        if (k % 2 === 0) s.gem([0, -2.29, 1.093], [0.069, 0.228, 0.049], gleam, mount);
      }
      s.drum([0, -4.277, 0], 0.084, 0.088, 0.467, 6, slate, b);
      s.gem([0, -4.547, 0], [0.372, 0.573, 0.371], gold, b);
      s.block([0, -5.452, 0], [0.286, 1.126, 0.095], 0xce4642, b);
      s.block([0, -5.657, 0.052], [0.101, 0.561, 0.045], gleam, b);
    },
    (b, t) => {
      b.rotation.z = 0.167 * Math.sin(t * (1.23 / Math.sqrt(scale)) + 0.41 * x);
    },
  );
}

export const belltower: Build = (s, sites) => {
  throne(s, sites, 42, g => {
    for (const side of pair) {
      belfry(s, g, side * 17.4, -57, 27.45, 7.7);
      belfry(s, g, side * 28.45, -59, 12.48, 5.61);
      s.beam(g, [side * 15, 14, 3.38], [side * 9.75, 23.52, 3.38], 1.07, turquoise);
      s.tether(g, [0, 35.27, 0], [side * 32.52, 15.37, 1.351], 6.78, 0.247, gold);
      s.tether(g, [0, 35, 0], [side * 27.81, -11, 1.361], 11.13, 0.187, slate);
      s.arch(g, [side * 23, 4, 0], 5.635, 1.334, 4, [chalk, moss], 15);
      s.arch(g, [side * 23, -11, 0], 5.635, 1.334, 4, [moss, shade], 15);
      for (let i = 0; i < 4; i++) {
        const l = s.group([side * (10.56 + i * 0.667), 12, -0.136], g);
        s.block([0, 4, 0], [0.336, 8 + i * 1.056, 0.45], gold, l);
        s.gem([0, -i * 0.563, 0], [0.201, 0.782, 0.25], gleam, l);
      }
    }
    s.arch(g, [0, 19, 0], 15.7, 2.472, 6.965, [chalk, shade, moss], 31, 0, 1.229);
    s.arch(g, [0, 19, 0], 15.7, 2.472, 6.965, [chalk, shade], 23, 1.587, 1.555);
    s.arch(g, [0, 19, 3.418], 14.671, 0.397, 0.569, [gold, gleam], 41);
    for (const [y, h, w, c] of [
      [25, 1.54, 38, turquoise],
      [24, 0.394, 37, gold],
      [22.79, 1.83, 32, slate],
      [21.72, 0.32, 32.4, gleam],
    ] as const) {
      s.block([0, y, 0], [w, h, 5.112], c, g);
    }
    bell(s, g, 0, 21.79, 0, 4.58);
    s.glow(g, [0, 6.47, 6], 11, '#ffc377', 0.288);
    s.shaft(g, [0, 3.478, 0], [0, -28, 1.289], 9, 0xffc75e, 0.317);
  });
  wings(s, sites, (g, side, i) => {
    const high = (i + side * 0.5) % 3;
    const top = 7.55 + 5.65 * high;
    const w = 3.737 + seed(i + side) * 1.23;
    belfry(s, g, 5.58 * side, -38, top, w);
    belfry(s, g, -4.627 * side, -43, top - 8.662, w * 0.811);
    s.arch(g, [0.391 * side, top - 10.024, 0], 5.157, 0.966, 2.729, [chalk, chalk, moss, shade], 15);
    s.beam(g, [-4.87 * side, top - 12.045, -2.26], [5.86 * side, top - 12.045, -2.26], 0.667, turquoise, 1.06);
    s.beam(g, [0.11, top - 4.85, 0.463], [0.11, top - 7.6, 0.463], 0.24, gold);
    bell(s, g, 0.11, top - 7.32, 0.463, 1.384);
    const cableY = top + 1.43;
    s.tether(g, [-5 * side, top - 6.835, 0], [5.75 * side, cableY, 0], 3.415, 0.123, slate);
    for (let j = 0; j < 5; j++) {
      const block = s.group([side * (5.694 - j * 1.63), top - 18.567 - j * 1.53, 4.34], g);
      block.rotation.z = side * (0.076 + j * 0.131);
      s.block([0, 0, 0], [1.411, 0.87, 2.21], chalk, block);
      s.block([0, -0.533, 0], [1.46, 0.212, 2.343], gold, block);
    }
  });
  for (const [i, site] of sites.entries()) {
    if (i === 0 || i === sites.length - 1) continue;
    s.overpass([0, site.y + 20, site.z - 9], g => {
      for (const dx of [-1, 1]) {
        s.tether(g, [-36, 4, dx * 2], [36, 4, dx * 2], 8.683 + dx, 0.15, slate);
      }
      for (const x of [-21, -12, 12, 21]) bell(s, g, x, -5.68 + (x * x) / 143, 1.96, 0.89);
    });
  }
};
