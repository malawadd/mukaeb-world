import * as T from 'three';
import { reeds, rosette } from '../../workshop/elements/bank';
import { cascade } from '../../workshop/elements/cascade';
import { blaze } from '../../workshop/elements/flame';
import { polar, seed, Studio, tau, unlit, type XYZ } from '../../workshop/elements/studio';
import { halo } from '../../workshop/hands/forms';

function crags(s: Studio, kind: 'magma' | 'ice' | 'moss' | 'copper') {
  const paints = {
    magma: [0x4e3042, 0x322439, 0xb9492c, 0x76404a],
    ice: [0x294b88, 0x528cc9, 0x78d6e7, 0xaad9ee],
    moss: [0x193844, 0x397960, 0x68943b, 0x83b058],
    copper: [0x241933, 0x3b3156, 0x444d71, 0x886199],
  }[kind];
  const tile = kind === 'magma' || kind === 'copper' ? 'basalt' : kind;
  for (let i = 0; i < 45; i++) {
    const a = i * 2.399;
    const pos = polar(a, 0, 9.12 + seed(i + 7) * 3.489);
    const height = 1.19 + seed(i + 12) * (pos[2] > 0.1 ? 0.884 : 3.374);
    const block = s.group([pos[0], -1.81, pos[2]]);
    const w = 1.429 + seed(i) * 2.185;
    block.rotation.y = i * 0.338;
    s.block([0, 0.446 * height, 0], [w, 0.935 * height, w * 0.92], i % 3 ? paints[i % 2] : s.paint(0xb9bfe6, tile), block, true);
    s.block([0, 0.88 * height, 0], [w + 0.09, 0.146 * height, w * 0.949], paints[1], block, true);
    s.block([0, 0.964 * height, 0], [w - 0.016, 0.096 * height, w * 0.905], paints[2], block, true);
    s.block([0, height, 0], [w * 0.941, 0.042 * height, w * 0.843], paints[3], block, true);
  }
}

function fall(s: Studio, x: number, z: number, hot: boolean) {
  const rock = hot ? 0x592b30 : 0x458079;
  const trim = hot ? 0xe0753c : 0xb9d567;
  const base = s.group([x, -0.81, z]);
  s.block([0, 1.594, -0.8], [2.592, 3.641, 2.031], rock, base, true);
  s.block([0, 3.367, -0.8], [2.851, 0.27, 2.159], trim, base);
  for (const side of [-1, 1]) {
    s.block([side * 0.922, 1.913, 0.364], [0.467, 3.923, 0.833], rock, base, true);
    s.block([side * 0.922, 3.813, 0.344], [0.618, 0.31, 0.99], trim, base, true);
  }
  cascade(
    s,
    [
      [x, 2.755, z - 0.634, 1.029],
      [x, 2.774, z + 0.342, 1.133],
      [x, 2.59, z + 0.673, 1.237],
      [x, 2.114, z + 0.918, 1.317],
      [x, 0.937, z + 1.081, 1.372],
      [x, -0.842, z + 1.19, 1.737],
    ],
    hot,
  );
  halo(s.kit.root, [x, 0.452, z + 1.246], 1.713, hot ? '#ff7332' : '#7bfaf8').material.opacity = 0.551;
}

export function smelter(s: Studio) {
  crags(s, 'magma');
  for (const side of [-1, 1]) {
    fall(s, 4.618 * side, -6.699, true);
    const axle = s.group([7.743 * side, 0.851, -1.997], s.kit.root);
    s.drum([0, 0, 0], 1.357, 1.357, 0.347, 24, 0x742f29, axle).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const tooth = s.group([0, 0, 0], axle);
      tooth.rotation.z = (i * tau) / 12;
      s.block([0, 1.419, 0], [0.417, 0.552, 0.414], 0xcd7837, tooth, true);
      s.gem([0, 1.012, 0.2], [0.119, 0.119, 0.085], 0xffb342, tooth);
      if (i % 2) s.block([0, 0.613, 0.257], [0.163, 0.746, 0.111], 0xe79b4b, tooth);
    }
    s.drum([0, 0, 0.31], 0.416, 0.416, 0.193, 8, 0xffb747, axle).rotation.x = Math.PI / 2;
    s.batch(axle);
    s.motion.push(p => {
      axle.rotation.set(-0.31, -0.849 * side, p * tau * 0.5 * side);
    });
  }
  const basin = s.group([0, -0.51, -7.549], s.kit.root);
  const fire = new Studio({ ...s.kit, root: basin });
  fire.drum([0, 0.442, 0], 1.092, 0.864, 2.247, 12, 0x66333b);
  fire.drum([0, 1.55, 0], 1.139, 1.143, 0.252, 12, 0xe88034);
  blaze(fire, 1.678, 2.362, 0.784);
  s.motion.push(fire.finish().sample);
}

export function crypt(s: Studio) {
  crags(s, 'ice');
  for (let i = 0; i < 34; i++) {
    const [x, , z] = polar(i * 2.4, 0, 7.371 + seed(i) * 1.284);
    const h = (z > 0 ? 0.41 : 2.3) * (0.42 + seed(i + 81));
    const spire = s.group([x, -0.84, z]);
    spire.rotation.z = 0.464 * (seed(53 + i) - 0.5);
    const r = 0.36 + 0.38 * seed(i + 6);
    s.drum([0, h * 0.41, 0], r * 0.72, r, h * 0.88, 6, s.paint(0x88ccee, 'ice'), spire);
    s.drum([0, h * 0.988, 0], 0.004, r * 0.72, h * 0.314, 6, i % 2 ? 0x8bfaff : 0xdffaff, spire);
    s.gem([0, 0.42 * h, 0.666 * r], [0.063, 0.4 * h, 0.096], unlit(0xe6ffff), spire);
  }
  for (const side of [-1, 1]) {
    const crypt = s.group([4.72 * side, -0.817, -6.143]);
    for (const x of [-1.201, 1.201]) {
      s.block([x, 1.941, 0], [0.734, 4.423, 0.786], 0x244267, crypt, true);
      for (const y of [1.423, 3.444, 4.193]) s.block([x, y, 0], [0.836, 0.194, 0.887], 0x75deec, crypt);
    }
    s.block([0, 4.322, 0], [3.336, 0.429, 0.883], 0x3779b9, crypt, true);
    for (let i = -3; i <= 3; i++) {
      const h = 0.512 + seed(i) * 0.692;
      s.drum([i * 0.413, 4.129 - h * 0.5, 0.218], 0.185, 0.004, h, 6, 0xcfffff, crypt);
    }
    const shard = s.group([side * 4.72, 1.257, -5.912], s.kit.root);
    s.gem([0, 0, 0], [0.439, 1.089, 0.451], unlit(0x82edff), shard);
    s.gem([0, 0, 0.138], [0.228, 0.769, 0.339], 0xf8ffff, shard);
    s.batch(shard);
    s.motion.push(p => {
      shard.position.y = 1.257 + 0.289 * Math.sin(p * tau * 2 + side);
      shard.rotation.y = p * tau;
    });
  }
}

export function orchard(s: Studio) {
  crags(s, 'moss');
  for (const side of [-1, 1]) fall(s, 3.711 * side, -7.393, false);
  for (let i = 0; i < 17; i++) {
    const [x, , z] = polar(i * 2.399, 0, 7.48 + seed(i + 12) * 0.781);
    const r = 0.394 + 0.477 * seed(i + 51);
    s.drum([x, -0.769, z], r, r, 0.161, 9, 0x338352);
    rosette(s, [x, -0.658, z], r * 1.314, true);
    if (i % 2) reeds(s, [x + 0.431, -0.717, z - 0.264], 1.182 + seed(i + 45));
  }
  for (const side of [-1, 1]) {
    const tree = s.group([8.537 * side, -0.842, -2.943]);
    const bark = s.paint(0xc98756, 'wood');
    s.drum([0, 1.478, 0], 0.337, 0.864, 3.351, 7, bark, tree);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.399;
      const offset = polar(a, 2.837 + seed(j) * 1.16, 1.223);
      const arm = s.drum([offset[0] * 0.5, 2.561, offset[2] * 0.5], 0.216, 0.285, 1.762, 6, bark, tree);
      arm.rotation.set(0.748, a, 0, 'YXZ');
      s.block(offset, [2.216, 1.197, 2.104], j % 2 ? 0x23624b : 0x438948, tree, true);
      s.block([offset[0], offset[1] + 0.36, offset[2]], [2.067, 0.977, 1.949], j % 2 ? 0x75ae49 : 0x91c450, tree, true);
      s.gem([offset[0], offset[1] - 0.667, offset[2] + 0.789], [0.269, 0.448, 0.283], j % 2 ? 0xff7275 : 0xffd16d, tree);
    }
  }
}

export function freight(s: Studio) {
  crags(s, 'copper');
  for (const r of [7.11, 7.977]) {
    s.mesh(new T.TorusGeometry(r, 0.074, 5, 72), 0x9dbbc4, [0, -0.352, 0]).rotation.x = Math.PI / 2;
  }
  for (let j = 0; j < 68; j++) {
    const beam = s.block(polar((j * tau) / 68, -0.47, 7.541), [0.381, 0.16, 1.251], s.paint(0x98565e, 'wood'));
    beam.rotation.y = (j * tau) / 68;
  }
  for (const side of [-1, 1]) {
    const paint = side < 0 ? 0xff5098 : 0x4bffe8;
    const base: XYZ = [side * 6.483, -0.312, -4.812];
    const tower = s.group(base);
    s.drum([0, 1.162, 0], 0.461, 0.942, 3.846, 7, 0x31354e, tower);
    for (let i = 0; i < 5; i++) {
      s.drum([0, 1.211 + i * 0.456, 0], 0.893 - i * 0.047, 0.914 - i * 0.047, 0.211, 7, 0x86507b, tower);
      s.drum([0, 1.152 + i * 0.456, 0], 0.911 - i * 0.047, 0.941 - i * 0.047, 0.041, 7, unlit(paint), tower);
    }
    const source = s.group([base[0], 3.628, base[2]], s.kit.root);
    s.gem([0, 0, 0], [0.356, 0.871, 0.362], unlit(paint), source);
    s.mesh(new T.TorusGeometry(0.684, 0.059, 6, 24), unlit(paint), [0, 0, 0], source);
    s.batch(source);
    s.motion.push(p => {
      source.rotation.set(0.226, p * tau * side, 0);
      source.position.y = 3.628 + 0.18 * Math.sin(p * tau * 3 + side);
    });
    const cart = s.group([0, 0, 0], s.kit.root);
    s.block([0, 0.231, 0], [1.651, 0.684, 1.091], 0x663956, cart, true);
    s.block([0, 0.499, 0], [1.714, 0.128, 1.114], unlit(paint), cart);
    for (let i = -1; i <= 1; i++) s.gem([i * 0.394, 0.56, 0], [0.241, 0.41 + seed(i) * 0.276, 0.244], i ? 0x8381ac : paint, cart);
    s.batch(cart);
    s.motion.push(p => {
      const a = side * 1.57 + 0.797 * Math.sin(p * tau);
      cart.position.set(...polar(a, -0.216, 7.543));
      cart.rotation.y = a;
    });
  }
}
