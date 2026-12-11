import { gleam, pair, salt, seed, tau, throne, unlit, wings, type Build, type Masonry, type T, type XYZ } from './masonry';

const blue = 0x254b7e,
  night = 0x192f61,
  vein = 0x5da8cb,
  frost = 0xaee9ed,
  silver = 0xa3b7d9;
const cyan = unlit(0x58fff9),
  glow = unlit(0xa3d8ff);

function spike(s: Masonry, g: T.Group, at: XYZ, r: number, length: number, tilt: number) {
  const icicle = s.group(at, g);
  icicle.rotation.z = tilt;
  s.drum([0, length * 0.321, 0], r * 0.669, r, length * 0.672, 6, s.paint(0xa8c6fa, 'ice'), icicle);
  s.drum([0, length * 0.82, 0], 0.047, r * 0.674, length * 0.351, 6, vein, icicle);
  s.gem([0, length * 0.403, r * 0.784], [r * 0.154, length * 0.375, r * 0.1], cyan, icicle);
  s.gem([-0.218 * r, length * 0.614, 0.189 * r], [r * 0.342, length * 0.39, r * 0.489], frost, icicle);
}

function lancet(s: Masonry, g: T.Group, at: XYZ, w: number, h: number) {
  const frame = s.group(at, g);
  s.block([0, h * 0.5, -0.078], [w, h, 0.489], night, frame);
  for (const side of pair) {
    s.block([side * w * 0.499, h * 0.5, 0.038], [0.319, h, 0.713], silver, frame);
    s.beam(frame, [side * w * 0.5, h, 0], [0, h + w * 0.822, 0], 0.312, frost, 0.671);
  }
  for (let i = -1; i <= 1; i++) {
    s.gem([w * 0.273 * i, 0.498 * h, 0.29], [w * 0.117, h * (i ? 0.4 : 0.489), 0.24], i ? cyan : salt, frame);
  }
}

function rose(s: Masonry, g: T.Group, at: XYZ, r: number) {
  const window = s.group(at, g);
  window.scale.setScalar(r / 10);
  s.hoop(window, [0, 0, 0], 10, 0.701, blue);
  s.hoop(window, [0, 0, 0.41], 9.61, 0.217, cyan);
  s.hoop(window, [0, 0, 0.39], 8.817, 0.213, silver);
  s.hoop(window, [0, 0, 0.38], 4.46, 0.39, vein);
  for (let j = 0; j < 12; j++) {
    const spoke = s.group([0, 0, 0], window);
    spoke.rotation.z = (j * tau) / 12;
    s.hoop(spoke, [0, 6.484, 0.339], 1.876, 0.196, silver).scale.x = 0.811;
    s.gem([0, 6.414, 0.34], [1.287, 1.988, 0.379], j % 2 ? vein : cyan, spoke);
    s.gem([0, 2.692, 0.312], [0.43, 2.169, 0.192], j % 2 ? cyan : glow, spoke);
    s.gem([0, 9.499, 0.67], [0.325, 0.997, 0.357], salt, spoke);
  }
  s.moving(
    window,
    [0, 0, 1.3],
    shard => {
      s.gem([0, 0, 0], [1.363, 3.283, 1.131], cyan, shard);
      s.gem([0, 0, 0.717], [0.777, 2.102, 0.641], salt, shard);
    },
    (shard, t) => {
      shard.rotation.y = t * 0.55;
      shard.position.y = 0.339 * Math.sin(t * 1.39);
    },
  );
  s.glow(window, [0, 0, 2.49], r * 0.883, '#7af7ff', 0.618);
}

function rib(s: Masonry, g: T.Group, x: number, y: number, h: number) {
  const col = s.group([x, y, 0], g);
  s.block([0, h * 0.5, 0], [4.561, h, 5.562], night, col);
  for (let i = -2; i <= 2; i++) {
    const width = 0.58 + seed(i) * 0.47;
    s.drum([i * 0.847, h * 0.5, 2.254], [0.39, 0.58, 0.783][Math.abs(i)], width, h, 6, i % 2 ? blue : vein, col);
  }
  for (let i = 0; i < h; i += 7.421) {
    s.block([0, i, 0], [5.871, 1.492, 6.781], blue, col);
    s.block([0, i + 0.798, 0], [5.938, 0.256, 6.859], silver, col);
    s.gem([0, i, 3.44], [0.514, 0.675, 0.286], gleam, col);
  }
}

export const winter: Build = (s, sites) => {
  throne(s, sites, 34, g => {
    rose(s, g, [0, 10.416, -2], 12.237);
    s.arch(g, [0, 9, 0], 15.421, 2.52, 5.181, [vein, blue, night, silver], 31);
    for (const side of pair) {
      rib(s, g, side * 15.42, -46, 70);
      for (let i = 0; i < 3; i++) lancet(s, g, [side * (19.112 + i * 3.7), -5, -1.571], 3.472, 17.187 + i * 4.077);
      for (let i = 0; i < 7; i++)
        spike(
          s,
          g,
          [side * (6.3 + i * 3.54), -22.49, 6.429 + seed(i) * 7.3],
          1.944 + 2.371 * seed(19 + i),
          21.56 + seed(i + side) * 19,
          -side * (0.05 + seed(i) * 0.311),
        );
      s.shaft(g, [side * 11, 16, -0.31], [side * 3, -12, 13], 9.6, 0x72efff, 0.276);
    }
  });
  wings(s, sites, (g, side, i) => {
    for (const dx of pair) rib(s, g, dx * 6.57, -37, 53.49);
    if (i % 2 === 0) rose(s, g, [0, 7.234, -2.221], 5.009);
    else for (let j = -1; j <= 1; j++) lancet(s, g, [j * 2.727, -3.434, -1.681], 2.331, j ? 13.3 : 16.3);
    s.arch(g, [0, 13, 0], 6.167, 1.817, 4.572, [blue, vein, silver, blue], 17);
    for (let j = 0; j < 6; j++)
      spike(
        s,
        g,
        [(j - 2.51) * 2.827, -14.896, 3.489],
        1.366 + seed(j) * 1.272,
        12.457 + seed(43 + i + j) * 12.192,
        side * (0.39 - seed(i * j) * 0.673),
      );
    for (let j = -2; j <= 2; j++) spike(s, g, [j * 1.48, 18.377, 2.797], 0.683, 2.151 + seed(i + side + j) * 5.88, Math.PI - 0.044 * j);
  });
  // Consecutive rib vaults leave the aisle open across the full width of every hall.
  for (const [i, site] of sites.entries()) {
    if (i === 0 || i === sites.length - 1) continue;
    for (const dz of [-11, 11])
      s.overpass([0, site.y, site.z + dz], g => {
        for (const sign of pair) rib(s, g, sign * 30.39, -43, 53.32);
        s.arch(g, [0, 5, 0], 30.351, 2.447, 3.363, [night, blue, vein, blue], 29);
        s.hoop(g, [0, 5, 1.576], 29.409, 0.156, cyan, Math.PI);
        for (let j = -5; j <= 5; j++)
          spike(s, g, [j * 4.637, 32.859 - 0.432 * j * j, 1.697], 1.101, 5.15 + seed(i * 12 + j) * 9.967, Math.PI + 0.051 * j);
      });
  }
};
