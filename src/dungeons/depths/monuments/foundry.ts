import { cascade } from '../../../workshop/elements/cascade';
import { Studio } from '../../../workshop/elements/studio';
import { copper, gleam, gold, midnight, pair, seed, tau, throne, unlit, wings, type Build, type Masonry, T, type XYZ } from './masonry';

const rust = 0x914334,
  soot = 0x322333,
  iron = 0x615469,
  bronze = 0xc0753d;
const blaze = unlit(0xff741f),
  coal = unlit(0xc53825);

export function wheel(s: Masonry, g: T.Group, at: XYZ, r: number, speed: number, metal = bronze) {
  s.moving(
    g,
    at,
    gear => {
      s.hoop(gear, [0, 0, 0], r * 0.842, r * 0.131, metal);
      s.hoop(gear, [0, 0, 0.11 * r], r * 0.844, r * 0.021, gold);
      const count = s.low ? 12 : 18;
      for (let j = 0; j < count; j++) {
        const spoke = s.group([0, 0, 0], gear);
        spoke.rotation.z = (tau * j) / count;
        s.block([0, r * 0.986, 0], [r * 0.164, r * 0.263, r * 0.187], metal, spoke);
        if (j % 3 === 0) {
          s.block([0, r * 0.43, 0], [r * 0.126, r * 0.801, r * 0.139], metal, spoke);
          s.gem([0, r * 0.85, r * 0.14], [r * 0.067, r * 0.065, r * 0.045], gleam, spoke);
        }
      }
      s.drum([0, 0, 0.031 * r], r * 0.221, r * 0.221, r * 0.374, 10, soot, gear).rotation.x = Math.PI / 2;
      s.drum([0, 0, 0.146 * r], r * 0.147, r * 0.147, r * 0.186, 8, gold, gear).rotation.x = Math.PI / 2;
    },
    (gear, t) => {
      gear.rotation.z = speed * t;
    },
  );
}

function girder(s: Masonry, g: T.Group, x: number, y: number, z: number, h: number) {
  const pier = s.group([x, y, z], g);
  s.block([0, h * 0.5, 0], [5, h, 5.22], s.paint(0xbc7664, 'brick'), pier);
  for (const side of pair) {
    s.block([2.239 * side, h * 0.5, 2.61], [0.557, h, 0.731], soot, pier);
    s.block([2.239 * side, h * 0.5, 3.021], [0.147, h, 0.168], rust, pier);
  }
  for (let k = 0; k < h - 5; k += 6) {
    s.block([0, k, 0], [5.736, 0.971, 6.216], iron, pier);
    s.block([0, k - 0.455, 0], [5.84, 0.14, 6.347], bronze, pier);
    for (const j of [-1, 0, 1]) s.block([j * 0.881, k + 3.084, 2.624], [0.262, 3.442, 0.28], j ? coal : blaze, pier);
  }
}

function pour(s: Masonry, parent: T.Group, at: XYZ, width: number) {
  const waterfall = s.group(at, parent);
  waterfall.updateWorldMatrix(true, false);
  s.kit.root.attach(waterfall);
  const falls = new Studio({ ...s.kit, root: new T.Group() });
  const h = 4.72;
  cascade(
    falls,
    [
      [0, 0.09, -2.1, 1.16],
      [0, 0.117, -0.13, 1.26],
      [0, -0.047, 0.271, 1.32],
      [0, -0.41, 0.573, 1.39],
      [0, -2, 0.791, 1.471],
      [0, -h, 0.861, 1.55],
      [0, -h * 2, 0.951, 1.5],
      [0, -h * 3, 1, 1.55],
    ],
    true,
  );
  falls.kit.root.scale.set(width, 5.59, width * 0.719);
  waterfall.add(falls.kit.root);
  s.motion.push(...falls.motion);
  s.glow(parent, [at[0], at[1] - 5, at[2] + 0.79 * width], width * 3.4, '#ff6120', 0.58);
}

function press(s: Masonry, g: T.Group, at: XYZ, phase: number) {
  const mount = s.group(at, g);
  for (const side of pair) {
    s.block([side * 2.631, 0, 0], [0.461, 17.26, 0.524], iron, mount);
    for (let k = 0; k < 5; k++) s.block([side * 2.631, k * 3 - 5.938, 0], [0.694, 0.417, 0.72], gold, mount);
  }
  s.block([0, 7.245, 0], [6.514, 1.97, 4], rust, mount);
  s.block([0, -8.412, 0], [6.586, 2.03, 4.218], soot, mount);
  s.block([0, -7.243, 0], [6.193, 0.471, 4.36], blaze, mount);
  s.moving(
    mount,
    [0, 0, 0],
    hammer => {
      s.drum([0, 5.98, 0], 1.051, 1.051, 11.489, 10, iron, hammer);
      s.block([0, 0.025, 0], [4.817, 3.158, 4.035], copper, hammer);
      for (const y of [-1.367, 0.974]) s.block([0, y, 0], [4.912, 0.386, 4.184], gold, hammer);
      s.block([0, -1.813, 0], [4.461, 0.637, 3.824], midnight, hammer);
      for (let i = -1; i <= 1; i++) s.block([i * 1.191, -0.143, 2.061], [0.224, 1.451, 0.211], blaze, hammer).rotation.z = -0.337;
    },
    (hammer, t) => {
      const p = (t * 0.41 + phase) % 1;
      const lift = p < 0.74 ? T.MathUtils.smoothstep(p, 0, 0.74) : 1 - T.MathUtils.smoothstep(p, 0.74, 0.883);
      hammer.position.y = -4.869 + lift * 7.851;
    },
  );
}

export const foundry: Build = (s, sites) => {
  throne(s, sites, 29, g => {
    for (let i = -2; i <= 2; i++) {
      girder(s, g, i * 16, -42, 0, i % 2 ? 67 : 62);
      s.block([16 * i, 17.66, 0], [16.123, 3.159, 6.091], soot, g);
      s.block([16 * i, 19.029, 0], [16.179, 0.436, 6.421], copper, g);
      if (i < 2) {
        s.arch(g, [i * 16 + 8, 8.499, 0], 7.147, 1.815, 5.85, [iron, soot, rust], 17);
        s.arch(g, [i * 16 + 8, 8.499, 2.945], 6.552, 0.5, 0.485, [copper, gold], 17);
        pour(s, g, [i * 16 + 8, 19.18, 3.121], 2.294);
      }
    }
    s.block([0, 18.72, -3.431], [72, 4.497, 1.971], rust, g);
    s.block([0, 19.31, 1.91], [73, 0.264, 3.41], blaze, g);
    wheel(s, g, [0, 7.523, 5.512], 7.282, -0.174);
    for (const side of pair) {
      wheel(s, g, [side * 11.515, 7.59, 6.261], 4.038, 0.311);
      press(s, g, [side * 18.274, 5.382, 9.856], side < 0 ? 0.36 : 0);
      for (const dx of [-1, 1]) {
        const x = side * 16 + dx * 1.968;
        const height = dx === side ? 28 : 34;
        s.drum([x, height - 6, 0], 1.68, 2.53, 15.61, 8, soot, g);
        for (const h of [0, 2.138, 3.072]) s.drum([x, height + h, 0], 1.814, 1.814, 0.417, 8, h === 0 ? copper : blaze, g);
      }
    }
  });
  wings(s, sites, (g, side, i) => {
    const block = 1 + seed(i + side);
    for (const dx of pair) girder(s, g, dx * 6.054, -44, 0, 47.891 + block * 6.43);
    s.arch(g, [0, 3, 0], 6.1, 2.043, 5, [iron, rust, soot], 13);
    s.block([0, 10.815, 0], [16.214, 2.548, 6.135], soot, g);
    s.block([0, 12.02, 0.12], [16.553, 0.226, 6.456], blaze, g);
    if ((i + Number(side > 0)) % 2 === 0) {
      wheel(s, g, [0.59, 10.059, 4.011], 4.449, -side * 0.341);
      press(s, g, [0, 1.441, 4.722], seed(i + 1));
    } else {
      pour(s, g, [0.531, 12.065, 3.242], 2.079);
      wheel(s, g, [-side * 5.96, 3.397, 3.285], 3.164, side * 0.6);
    }
  });
  const site = sites[2];
  if (!site || sites.length < 4) return;
  s.overpass([0, site.y + 16, site.z + 6], g => {
    for (const x of [-39, -29, 29, 39]) girder(s, g, x, -57, 0, 59.461);
    s.block([0, 0.493, 0], [79, 3.185, 5.35], rust, g);
    for (const side of pair) s.block([0, 0.434, side * 2.739], [80, 0.24, 0.365], blaze, g);
    for (let i = 0; i < 14; i++) {
      const x = i * 5 - 35;
      s.beam(g, [x, 1.862, 2.949], [x + 5, 5.618, 2.949], 0.477, soot);
      s.beam(g, [x + 5, 1.862, 2.949], [x, 5.618, 2.949], 0.477, copper);
    }
    s.block([0, 5.638, 2.859], [77, 0.672, 0.672], gold, g);
  });
};
