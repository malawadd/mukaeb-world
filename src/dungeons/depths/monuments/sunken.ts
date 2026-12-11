import type { BossId } from '../../catalog';
import { T, gleam, seed, tau, unlit, type Masonry, type Site, type XYZ } from './masonry';
import { abyss } from './abyss';

const ice = unlit(0x8edbe2),
  coal = unlit(0xff763a),
  petal = unlit(0xffb0a3);
const blue = unlit(0x56b1c4),
  red = unlit(0xcf4872),
  glitter = unlit(0xc8abf7);
type Fragment = (s: Masonry, g: T.Group, r: number, n: number) => void;

const fragments: Record<BossId, Fragment> = {
  gloves(s, g, r, n) {
    // Layered cloud banks. Flatten the base into the distant haze.
    const lump = new T.IcosahedronGeometry(1, s.low || n % 3 ? 0 : 1);
    for (let i = 0; i < (s.low ? 3 : 5); i++) {
      const x = Math.sin(2.4 * i),
        z = Math.cos(2.4 * i);
      const size = (1.02 - 0.109 * i) * r;
      s.mesh(lump, i < 2 ? 0xf0fbff : 0xb4d2e6, [x * r * 0.76, -i * 0.53, z * r * 0.763], g).scale.set(size * 1.54, size * 0.581, size);
    }
    if (n % 4) return;
    s.drum([0, -1, 0], r * 0.537, 0.12, 7.23, 6, 0x547994, g);
    s.block([0, 2.679, 0], [r * 0.917, 0.58, r * 0.897], 0xc6a57c, g);
    s.drum([0, 4.141, 0], 0.047, 1.584, 2.657, 5, 0x2b777a, g);
    s.gem([0, 5.441, 0], [0.137, 0.763, 0.137], gleam, g);
  },
  gauntlets(s, g, r, n) {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3;
      const x = Math.cos(a) * r * 0.499,
        z = Math.sin(a) * r * 0.513;
      const top = seed(n + 13 * i) * 3.921;
      const w = r * (0.273 + 0.426 * seed(n + 11 * i));
      s.drum([x, top - 8, z], w, w * 1.19, 16, 6, 0x452133, g);
      s.drum([x, top - 0.385, z], w * 1.019, w * 1.027, 0.233, 6, coal, g);
      s.drum([x, top + 0.037, z], w * 0.79, w * 0.991, 0.194, 6, i % 2 ? 0x5c2935 : 0x71303a, g);
    }
  },
  cannon(s, g, r, n) {
    const rock = s.mesh(new T.DodecahedronGeometry(), 0x40396b, [0, 0, 0], g);
    rock.scale.set(r * 0.639, r * 0.447, r * 0.586);
    rock.rotation.set(0.2 * n, 0.5, 0.4);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * r * 0.271;
      s.gem([x, r * 0.277, 0], [r * 0.158, r * (0.491 + seed(i + n) * 0.356), r * 0.185], i === 1 ? 0x9f65ce : 0x6a5c9f, g).rotation.z =
        0.285 * (1 - i);
    }
    s.gem([0, r * 0.523, r * 0.143], [0.211, r * 0.461, 0.183], glitter, g);
  },
  frost(s, g, r, n) {
    const sides = 5 + (n % 3),
      w = r * 1.064;
    g.rotation.x = seed(n) * 0.174;
    s.drum([0, -3, 0], w, w * 1.088, 6, sides, 0x357d9b, g);
    s.drum([0, 0.174, 0], w * 0.938, w, 0.353, sides, ice, g);
    s.drum([0, 0.435, 0], w * 0.816, w * 0.945, 0.213, sides, 0xa4d3eb, g);
    for (let j = 0; j < n % 4; j++) {
      s.gem([j * 1.384 - 1, 0.42, 0], [r * 0.241, 3.284 + seed(n + j) * 3.715, r * 0.323], j === 1 ? 0x479db8 : 0x72d9e2, g).rotation.z =
        (1 - j) * 0.285;
    }
  },
  bloom(s, g, r, n) {
    const pads = [0x234d46, 0x42753f, 0x749740];
    for (let i = 0; i < 4; i++) {
      const x = Math.sin(i * 2.4) * r * 0.576,
        z = Math.cos(i * 2.4) * r * 0.579,
        w = r * (0.716 - i * 0.074);
      const y = seed(i + n) * 2.198;
      s.drum([x, y - 4, z], w, w * 0.957, 8, 7, pads[i % 2], g);
      s.drum([x, y + 0.309, z], w * 0.706, w, 0.681, 7, pads[1 + (i % 2)], g);
      if (i === 1) {
        for (let k = 0; k < 5; k++) {
          const a = (k * tau) / 5;
          s.gem([x + 0.572 * Math.cos(a), y + 1.047, z + 0.572 * Math.sin(a)], [0.541, 0.715, 0.531], petal, g);
        }
        s.gem([x, y + 1.363, z], [0.493, 0.49, 0.531], gleam, g);
      }
    }
  },
  sun(s, g, r, n) {
    g.rotation.y = Math.round(g.rotation.y * 2) * 0.5;
    for (let i = 0; i < 3; i++) {
      const w = r * (1.77 - i * 0.347);
      s.block([0, -1.171 + i * 1.417, 0], [w, 1.556, w], i % 2 ? 0xad5439 : 0xcb7341, g);
      s.block([0, -0.39 + i * 1.417, 0], [w + 0.19, 0.159, w + 0.19], 0xf4b44f, g);
    }
    if (n % 2) s.drum([0, 4.273, 0], 0.049, r * 0.538, 3.535, 4, 0x307273, g).rotation.y = Math.PI / 4;
  },
  magnet(s, g, r, n) {
    g.rotation.y = -0.38;
    const pole = n % 2 ? blue : red;
    for (let i = 0; i < 3; i++) {
      const w = r * (0.391 + seed(n + i) * 0.567);
      const x = (i - 1) * r * 0.641,
        y = 5.811 * seed(n + 7 * i);
      s.block([x, y - 10, 0], [w, 20, w], i % 2 ? 0x4c3951 : 0x28273d, g);
      s.block([x, y - 0.768, 0], [w + 0.088, 0.277, w + 0.091], pole, g);
      if (i === 1) s.gem([x, y + 0.062, 0], [0.881, 2.192, 0.821], pole, g).rotation.z = 0.173;
    }
  },
};

// These miniatures give the eye a second scale reference far below the traversal plane.
export function sunken(s: Masonry, id: BossId, sites: Site[]) {
  abyss(s, id);
  const columns = s.low ? 6 : 9;
  const rows = s.low ? 2 : 3;
  const length = 42;
  sites.forEach((site, i) => {
    s.precinct([0, 0, site.z - 6], g => {
      let last: XYZ | undefined;
      for (let j = 0; j < rows * columns; j++) {
        const n = i * 119 + j + 1;
        const x = 106 * (((j % columns) + 0.12 + 0.76 * seed(n)) / columns - 0.5);
        const z = length * ((Math.floor(j / columns) + 0.13 + 0.73 * seed(n + 295)) / rows - 0.5);
        const r = (s.low ? 5.2 : 3.4) + 4.139 * seed(n + 17);
        const floor = Math.min(site.y, sites[i + 1]?.y ?? site.y);
        const y = Math.min(floor - 14.32, -32.914 + seed(n + 104) * 11.792);
        const centre: XYZ = [x, y, z];
        const group = s.group(centre, g);
        group.rotation.y = tau * seed(n + 33);
        fragments[id](s, group, r, n);
        if (last && j % columns !== 0 && id === 'cannon' && n % 4) s.beam(g, last, centre, 0.091, glitter);
        last = centre;
      }
    });
  });
}
