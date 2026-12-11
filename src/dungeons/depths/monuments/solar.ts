import {
  copper,
  gleam,
  gold,
  midnight,
  pair,
  salt,
  seed,
  tau,
  throne,
  unlit,
  wings,
  type Build,
  type Masonry,
  type T,
  type XYZ,
} from './masonry';

const ochre = 0xc46839,
  garnet = 0x843832,
  cyan = 0x09636e,
  tile = 0x3d8991,
  clay = 0xe19753;
const daylight = unlit(0xffb52b),
  shadow = unlit(0x271738);

function needle(s: Masonry, g: T.Group, at: XYZ, h: number, w: number) {
  const column = s.group(at, g);
  s.drum([0, h * 0.5, 0], w * 0.56, w, h, 4, s.paint(0xc07543, 'sandstone'), column).rotation.y = Math.PI / 4;
  s.drum([0, 1.067, 0], w * 1.226, w * 1.29, 2.379, 4, cyan, column).rotation.y = Math.PI / 4;
  s.drum([0, h + w * 0.678, 0], 0.035, w * 0.662, w * 1.476, 4, gold, column).rotation.y = Math.PI / 4;
  for (const f of [0.088, 0.133, 0.859, 0.958, 0.986]) {
    const r = w * (1.096 - f * 0.434);
    s.drum([0, h * f, 0], r, r, 0.537, 4, f === 0.958 ? gleam : gold, column).rotation.y = Math.PI / 4;
  }
  const tablet = s.group([0, h * 0.51, w * 0.554], column);
  tablet.rotation.x = -Math.atan((0.31 * w) / h);
  s.block([0, 0, 0], [0.436 * w, h * 0.585, 0.281], cyan, tablet);
  for (let j = -3; j <= 3; j++) {
    s.gem([0, j * h * 0.078, 0.187], [0.131 * w, h * 0.03, 0.095], j % 2 ? gleam : salt, tablet);
    if (j % 2 === 0) s.block([0, j * h * 0.078, 0.191], [0.381 * w, 0.184, 0.129], gold, tablet);
  }
}

function oracle(s: Masonry, g: T.Group, pos: XYZ, side: number) {
  const mask = s.group(pos, g);
  mask.rotation.y = -0.165 * side;
  s.block([0, -8, 0], [7.752, 14.549, 7.43], garnet, mask);
  s.block([0, -1.667, 0], [8.797, 1.572, 8.267], gold, mask);
  s.block([0, 0.316, 0], [8.796, 2.674, 7.046], cyan, mask, true);
  s.block([0, 3.65, 0.716], [6.312, 5.58, 5.42], midnight, mask, true);
  s.block([0, 5.885, 0.056], [8.698, 1.063, 7.338], tile, mask);
  s.block([0, 5.311, 0.406], [8.911, 0.445, 7.082], gold, mask);
  s.block([0, 1.55, 3.262], [2.414, 1.192, 1.036], gold, mask);
  for (const sign of pair) {
    s.gem([sign * 1.303, 3.87, 3.522], [0.818, 0.392, 0.433], gleam, mask).rotation.z = sign * 0.171;
    s.gem([sign * 2.547, 7.342, -0.137], [1.141, 3.313, 1.064], cyan, mask).rotation.z = -sign * 0.326;
    for (let i = 0; i < 6; i++) s.block([sign * 3.716, 4.586 - i * 0.868, 0.452], [1.312, 0.898, 6.73], i % 2 ? cyan : gold, mask);
  }
  s.gem([0, 3.028, 3.67], [0.658, 1.375, 1.276], copper, mask);
  s.gem([0, 5.582, 4.131], [0.828, 1.448, 0.36], gleam, mask);
}

function pyramid(s: Masonry, g: T.Group, base: number, width: number, levels: number) {
  const stone = s.paint(0xffb572, 'sandstone');
  for (let j = 0; j < levels; j++) {
    const w = width * (1 - (0.758 * j) / levels);
    const y = base + 2.571 * j;
    s.block([0, y, 0], [w, 2.718, w * 0.586], j % 2 ? ochre : stone, g);
    s.block([0, y + 1.056, 0], [w + 0.62, 0.48, w * 0.586 + 0.62], garnet, g);
    s.block([0, y + 1.369, 0], [w + 0.712, 0.153, w * 0.586 + 0.748], j % 3 === 0 ? gleam : gold, g);
    if (j % 2 === 0) {
      for (let k = 0; k < Math.floor(w / 2.197); k++) {
        const x = -(w - 2.1) * 0.5 + k * 2.197;
        s.block([x, y - 0.093, w * 0.293], [0.839, 1.792, 0.326], cyan, g);
      }
    }
  }
}

export const eclipse: Build = (s, sites) => {
  throne(s, sites, 53, g => {
    pyramid(s, g, -28, 89, 15);
    for (let j = 0; j < 46; j++) {
      const y = -23.016 + j * 0.74;
      const z = 28.363 - 0.403 * j;
      s.block([0, y, z], [8.723, 0.848, 6.316], j % 5 ? clay : gold, g);
      for (const side of pair) {
        s.block([side * 4.712, y + 0.161, z], [0.717, 1.147, 6.677], cyan, g);
        s.block([side * 4.712, y + 0.771, z], [0.794, 0.196, 6.714], gleam, g);
      }
    }
    for (const side of pair) {
      needle(s, g, [side * 18.771, -12, 9.43], 30.947, 4.336);
      oracle(s, g, [side * 12.13, 1.06, 17.892], side);
      s.shaft(g, [side * 10, 25, 0], [side * 14, -18, 27], 11, 0xffb753, 0.235);
    }
    const orb = s.group([0, 22.958, -8.472], g);
    s.drum([0, 0, 0], 12.449, 12.449, 0.963, 56, daylight, orb).rotation.x = Math.PI / 2;
    s.drum([0.582, 0.699, 0.717], 11.702, 11.702, 0.733, 56, shadow, orb).rotation.x = Math.PI / 2;
    s.hoop(orb, [0, 0, 0.144], 12.417, 0.438, salt);
    s.glow(g, [0, 22.5, -10.4], 31, '#ffa229', 0.784);
    s.moving(
      orb,
      [0, 0, 0],
      rays => {
        for (let i = 0; i < 48; i++) {
          const ray = s.group([0, 0, 0], rays);
          ray.rotation.z = (i * tau) / 48;
          s.gem([0, 14.988, 0], [i % 2 ? 0.284 : 0.686, i % 3 ? 1.795 : 3.567, 0.481], i % 2 ? gleam : daylight, ray);
        }
      },
      (r, t) => {
        r.rotation.z = t * 0.062;
      },
    );
  });
  wings(s, sites, (g, side, i) => {
    const rear = s.group([side * 6, -5, -10], g);
    pyramid(s, rear, -17, 29, 10);
    if (i % 2 === Number(side > 0)) {
      const idol = s.group([0.44, -0.883, 2], g);
      idol.scale.setScalar(1.627);
      oracle(s, idol, [0, 0, 0], side);
    } else {
      needle(s, g, [0.058, -19, 0], 34.933, 4.218);
      needle(s, g, [-5.54 * side, -22, 4.99], 26.77, 2.38);
    }
    for (let j = 0; j < 7; j++) {
      const fragment = s.group([side * (j * 1.75 - 5.24), -11.59 + seed(j) * 3.733, 5.442], g);
      fragment.rotation.z = seed(j + side) * 0.8 - 0.4;
      s.block([0, -12, 0], [2.5, 25, 4], ochre, fragment);
      s.block([0, 0.5, 0], [2.558, 0.276, 4.233], gold, fragment);
    }
  });
};
