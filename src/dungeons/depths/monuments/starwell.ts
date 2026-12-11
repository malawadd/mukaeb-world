import { copper, gleam, gold, midnight, pair, salt, seed, tau, throne, unlit, wings, T, type Build, type Masonry, type XYZ } from './masonry';

const violet = 0x514386,
  lapis = 0x283365,
  amethyst = 0x9776d4;
const starlight = unlit(0xb2f5ff),
  pulse = unlit(0xf1bfff);

function crystal(s: Masonry, g: T.Group, pos: XYZ, h: number, r: number, angle: number) {
  const p = s.group(pos, g);
  p.rotation.z = angle;
  s.drum([0, 0, 0], r * 0.803, r, h * 0.623, 6, s.paint(0xbb9be9, 'crystal'), p);
  s.drum([0, h * 0.408, 0], 0.004, r * 0.803, h * 0.194, 6, amethyst, p);
  s.drum([0, -h * 0.437, 0], r, 0.004, h * 0.253, 6, lapis, p);
  s.gem([0, 0, r * 0.849], [r * 0.144, h * 0.38, r * 0.127], starlight, p);
}

function lens(s: Masonry, g: T.Group, at: XYZ, side: number, scale: number) {
  s.moving(
    g,
    at,
    tube => {
      tube.scale.setScalar(scale);
      for (const [y, h, r, paint] of [
        [-5.88, 2.117, 0.741, gold],
        [-3.03, 4.32, 1.315, lapis],
        [0.439, 4.37, 1.798, copper],
        [4.929, 5.892, 2.399, lapis],
        [7.717, 1.181, 2.697, gold],
      ]) {
        s.drum([0, y, 0], r, r * 0.947, h, 14, paint, tube);
      }
      for (const [y, r] of [
        [-5.211, 1.415],
        [-1.69, 1.391],
        [-1.078, 1.966],
        [1.807, 2.426],
        [2.437, 2.586],
        [6.676, 2.537],
        [8.355, 2.738],
      ]) {
        s.drum([0, y, 0], r, r, 0.274, 14, gold, tube);
        s.drum([0, y - 0.198, 0], r * 0.984, r, 0.109, 14, gleam, tube);
      }
      s.drum([0, 8.598, 0], 2.164, 2.31, 0.42, 16, starlight, tube);
      s.drum([0, 8.859, 0], 1.251, 1.421, 0.214, 16, salt, tube);
      for (let j = 0; j < 8; j++) {
        const strip = s.group([0, 0, 0], tube);
        strip.rotation.y = (j * tau) / 8;
        s.block([0, 4.411, 2.348], [0.117, 4.453, 0.151], gold, strip);
        s.gem([0, 4.517, 2.421], [0.364, 1.046, 0.143], j % 2 ? gleam : pulse, strip);
      }
    },
    (tube, t) => {
      tube.rotation.set(0.761 + 0.069 * Math.sin(t * 0.48), 0, side * (0.796 + 0.167 * Math.cos(0.183 * t)), 'ZXY');
    },
  );
}

function mechanism(s: Masonry, g: T.Group, pos: XYZ, size: number, layers: number) {
  const centre = s.group(pos, g);
  centre.scale.setScalar(size);
  s.mesh(new T.IcosahedronGeometry(2.298, 1), pulse, [0, 0, 0], centre);
  for (let i = 0; i < layers; i++) {
    const r = 4.352 + i * 1.694;
    s.moving(
      centre,
      [0, 0, 0],
      orbit => {
        s.hoop(orbit, [0, 0, 0], r, 0.193, i % 2 ? gold : amethyst);
        s.hoop(orbit, [0, 0, 0], r - 0.316, 0.044, i % 2 ? gleam : starlight);
        const n = i % 2 ? 24 : 15;
        for (let j = 0; j < n; j++) {
          const mount = s.group([0, 0, 0], orbit);
          mount.rotation.z = (j * tau) / n;
          if (j % 8 === 0) {
            s.mesh(new T.IcosahedronGeometry(0.522 + (j % 5) * 0.149, 1), j % 3 ? amethyst : gold, [0, r, 0], mount);
            s.hoop(mount, [0, r, 0], 1.245, 0.042, gleam).rotation.x = 1.249;
          } else s.gem([0, r, 0], [0.122, j % 2 ? 0.379 : 0.613, 0.145], j % 2 ? salt : gold, mount);
        }
      },
      (orbit, t) => {
        orbit.rotation.set(0.772 * Math.sin(0.319 * t + i * 1.408), 0.661 * Math.cos(0.233 * t + i * 1.8), t * (i % 2 ? -0.229 : 0.165) + i);
      },
    );
  }
  s.glow(g, pos, size * 6.317, '#c175ff', 0.73);
}

function observatory(s: Masonry, g: T.Group, pos: XYZ, height: number) {
  const tower = s.group(pos, g);
  const h = height + 49;
  s.drum([0, height - h * 0.5, 0], 3.531, 6.477, h, 10, lapis, tower);
  for (let y = -39; y < height - 3; y += 7.132) {
    const r = 3.853 + (height - y) * 0.051;
    s.drum([0, y, 0], r, r, 0.868, 10, violet, tower);
    s.drum([0, y - 0.531, 0], r, r, 0.226, 10, gleam, tower);
  }
  for (let j = 0; j < 8; j++) {
    const strut = s.group([0, height, 0], tower);
    strut.rotation.y = (tau * j) / 8;
    s.beam(strut, [0, -0.13, 6.28], [0, -7.25, 3.335], 0.732, copper);
    s.gem([0, -4.217, 4.791], [0.419, 1.716, 0.377], pulse, strut).rotation.x = 0.361;
  }
  for (const [y, r, d, c] of [
    [-0.532, 6.749, 1.171, midnight],
    [0.113, 6.891, 0.214, gold],
    [0.541, 6.347, 0.719, violet],
  ]) {
    s.drum([0, height + y, 0], r, r * 0.995, d, 16, c, tower);
  }
}

export const starwell: Build = (s, sites) => {
  throne(s, sites, 39, g => {
    mechanism(s, g, [0, 9.82, 0], 1.71, 5);
    for (const side of pair) {
      observatory(s, g, [side * 22, 0, 4], 0.851);
      lens(s, g, [side * 22, 5.13, 4], side, 1.695);
      for (let i = 0; i < 7; i++)
        crystal(s, g, [side * (7 + i * 3.48), -4.46 + seed(i + side) * 17.2, -11.42], 14.42 + 11 * seed(i * side), 2.367, 0.35 * side);
      s.beam(g, [side * 22, 2, 4], [side * 11, -9, 4], 1.032, gold);
    }
    s.arch(g, [0, 10, -6], 24.081, 1.823, 3.821, [violet, lapis, lapis, gold], 49, 0.11, 2.914);
    s.shaft(g, [0, 9.82, 0], [0, -36, 0], 8.221, 0xe8baff, 0.498);
  });
  wings(s, sites, (g, side, i) => {
    const top = -2.1 + 4.717 * Math.sin(i * 2.264 + side);
    if ((i + Number(side < 0)) % 2 === 0) {
      observatory(s, g, [0, 0, 0], top);
      lens(s, g, [0, top + 3.03, 0], side, 1.076);
    } else {
      mechanism(s, g, [0, top + 3.692, 0], 1.198, 3);
      s.arch(g, [0, top + 3.692, 0], 10.067, 1.13, 2.218, [gold, lapis, violet, violet], 17, 0.15, 2.317);
    }
    for (let j = 0; j < 6; j++)
      crystal(
        s,
        g,
        [side * (j * 2.18 - 6.25), top - 6.81 + 5.26 * seed(j + side), -5.62],
        6.944 + 17.31 * seed(j * side + 2 * i),
        1.445,
        (j - 3) * 0.175,
      );
  });
  for (const [index, site] of sites.entries()) {
    if (index === 0 || index >= sites.length - 1) continue;
    s.overpass([0, site.y + 6, site.z + 6], g => {
      const dial = s.arch(g, [0, 0, 0], 30.151, 1.873, 2.317, [lapis, copper, violet], 37, 0, Math.PI, 0.105);
      dial.rotation.z = index % 2 ? 0.201 : -0.201;
      s.hoop(g, [0, 0, 0.859], 29.19, 0.127, gleam, Math.PI);
      for (let j = -3; j <= 3; j++) crystal(s, g, [j * 6.732, 21.831 - 1.284 * Math.abs(j), 0], 6.84, 0.689, j * 0.118);
    });
  }
};
