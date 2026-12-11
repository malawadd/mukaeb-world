import { copper, gleam, gold, pair, salt, seed, tau, throne, unlit, wings, type Build, type Masonry, type T, type XYZ } from './masonry';
import { wheel } from './foundry';

const deep = 0x21233a,
  plate = 0x53526c,
  iron = 0x353247,
  shell = 0x9e5362;
const north = unlit(0xff438c),
  south = unlit(0x45f8ff);

function truss(s: Masonry, g: T.Group, at: XYZ, span: number, height: number, count: number, vertical = false) {
  const rail = s.group(at, g);
  if (vertical) rail.rotation.z = Math.PI / 2;
  const size = span / count;
  for (const side of pair) {
    s.block([span / 2, side * height * 0.5, 0], [span + 0.365, 0.51, 1.261], deep, rail);
    s.block([span / 2, side * height * 0.5, 0.618], [span + 0.273, 0.177, 0.163], copper, rail);
  }
  for (let i = 0; i < count; i++) {
    const h = i % 2 ? height * 0.5 : -height * 0.5;
    s.beam(rail, [i * size, h, 0], [(i + 1) * size, -h, 0], 0.428, shell, 0.872);
    s.block([i * size, h, 0.619], [0.815, 0.726, 0.137], plate, rail);
    s.gem([i * size, h, 0.721], [0.154, 0.149, 0.106], i % 3 ? gold : gleam, rail);
  }
}

function ore(s: Masonry, g: T.Group, pos: XYZ, r: number, side: number) {
  const color = side < 0 ? north : south;
  s.moving(
    g,
    pos,
    o => {
      o.scale.setScalar(r);
      s.gem([0, 0, 0], [1.8, 2.874, 1.8], s.paint(0xffabdb, 'basalt'), o);
      for (let j = 0; j < 4; j++) {
        const slab = s.group([0, 0, 0], o);
        slab.rotation.y = (tau * j) / 4;
        s.gem([0, 0.237, 1.172], [0.257, 2.038, 0.668], color, slab);
      }
      s.hoop(o, [0, 0, 0], 2.062, 0.043, color).rotation.x = 1.243;
    },
    (o, t) => {
      o.rotation.y = t * 0.382 * side;
      o.position.y = Math.sin(t * 1.658 + pos[0]) * 0.354 * r;
    },
  );
  s.glow(g, pos, 3 * r, side < 0 ? '#fa2764' : '#2cdcff', 0.512);
}

function crane(s: Masonry, g: T.Group, height: number, side: number) {
  const color = side < 0 ? north : south;
  truss(s, g, [0, -46, 0], height + 46, 4.029, 14, true);
  truss(s, g, [-10, height, 0], 21.151, 2.124, 7);
  s.block([0, height, 0.615], [5.914, 3.288, 4.093], deep, g);
  for (let j = -1; j <= 1; j++) s.block([j * 1.432, height + 0.267, 2.74], [1.013, 1.207, 0.159], color, g);
  s.block([0, height + 4.436, 0], [1.212, 7.582, 1.65], shell, g);
  for (const dx of pair) s.beam(g, [0, height + 8.18, 0], [dx * 9.837, height + 1.13, 0], 0.132, plate);
  wheel(s, g, [side * 3.926, height - 2.111, 1.263], 2.245, side * 0.423, iron);
  const x = -side * 7.341;
  for (const dx of pair) s.beam(g, [x + dx * 0.382, height, 0], [x + dx * 0.382, height - 7.811, 0], 0.127, deep);
  s.drum([x, height - 8.036, 0], 1.137, 2.232, 1.044, 10, plate, g);
  s.drum([x, height - 8.666, 0], 2.356, 2.337, 0.271, 10, color, g);
  ore(s, g, [x, height - 12.557, 0], 1.105, side);
  s.block([side * 7.637, height - 1.49, 0], [4.304, 3.389, 3.481], iron, g);
  for (let j = -1; j <= 1; j++) s.block([side * 7.637 + j * 1.241, height - 1.49, 1.822], [0.394, 2.822, 0.172], gold, g).rotation.z = -0.383;
}

function coil(s: Masonry, g: T.Group, at: XYZ, side: number) {
  const magnet = s.group(at, g);
  const color = side < 0 ? north : south;
  s.block([0, -19, 0], [6.841, 43, 7.14], deep, magnet);
  s.drum([0, 6, 0], 3.341, 4.253, 14.1, 10, plate, magnet);
  for (let j = 0; j < 8; j++) {
    s.drum([0, j * 1.526, 0], 4.674, 4.674, 0.961, 12, j % 2 ? deep : shell, magnet);
    s.drum([0, j * 1.526 + 0.549, 0], 4.338, 4.338, 0.298, 12, color, magnet);
  }
  s.drum([0, 13, 0], 2.238, 4.182, 1.779, 10, iron, magnet);
  s.gem([0, 14.056, 0], [2.481, 4.116, 2.481], color, magnet);
  s.glow(magnet, [0, 14.067, 0], 7.48, side < 0 ? '#f63c81' : '#41e1ff');
}

export const quarry: Build = (s, sites) => {
  throne(s, sites, 35, g => {
    truss(s, g, [-37, -9, 0], 74, 5.964, 18);
    truss(s, g, [-27, 23, 0], 54, 3.671, 15);
    ore(s, g, [0, 8.16, 7], 2.731, 1);
    for (const side of pair) {
      const metal = side < 0 ? 0xab3568 : 0x258398;
      const paint = side < 0 ? north : south;
      coil(s, g, [side * 18.426, 1.781, 0], side);
      truss(s, g, [side * 21.678, -48, 0], 75, 4.496, 18, true);
      wheel(s, g, [side * 19.362, -3.557, 4.63], 7.745, -side * 0.151, shell);
      const pole = s.group([side * 10.312, 7.226, 5], g);
      s.block([0, 0, 0], [5.617, 19.648, 5.536], metal, pole);
      s.block([0, 7.593, 0], [5.759, 4.711, 5.863], plate, pole);
      s.block([0, 9.852, 0], [5.826, 0.822, 5.948], paint, pole);
      for (let i = 0; i < 4; i++) s.block([0, -2.11 + i * 1.609, 2.844], [5.732, 0.327, 0.387], paint, pole);
      s.arch(g, [0, -1.283, 5], 10.32, 5.592, 5.61, [metal], 13, side < 0 ? Math.PI : Math.PI * 1.5, Math.PI / 2);
      s.arch(g, [0, -1.283, 7.851], 10.32, 0.361, 0.489, [paint], 13, side < 0 ? Math.PI : Math.PI * 1.5, Math.PI / 2);
      const spark = s.group([side * 8.856, 17.376, 6.851], g);
      s.moving(
        spark,
        [0, 0, 0],
        bolt => {
          const points: XYZ[] = [
            [0, 0, 0],
            [-side * 2.57, -3.521, 0.279],
            [-side * 1.459, -3.781, 0.42],
            [-side * 5.966, -9.097, 0.492],
          ];
          for (let j = 0; j < points.length - 1; j++) s.beam(bolt, points[j], points[j + 1], 0.284, salt);
        },
        (bolt, t) => {
          bolt.visible = Math.sin(t * 7.59 + side) * Math.cos(t * 18.22) > 0.213;
        },
      );
    }
  });
  wings(s, sites, (g, side, i) => {
    if (i % 2 === Number(side < 0)) crane(s, g, 10.293 + seed(i) * 7.411, side);
    else coil(s, g, [0, -4.17, 0], side);
    for (let j = 0; j < 8; j++) {
      const w = 2.873 + 3.53 * seed(j + side),
        h = 19.62 + 18.484 * seed(i + j);
      const crag = s.group([(j - 3.615) * 2.572, -34, -6.17 - 3.718 * seed(j)], g);
      crag.rotation.z = (seed(j + 11) - 0.5) * 0.16;
      s.block([0, h * 0.5, 0], [w, h, w], s.paint(0xba94b8, 'basalt'), crag);
      s.block([0, h - 0.551, 0], [w + 0.092, 0.226, w + 0.086], side < 0 ? north : south, crag);
    }
  });
  for (const [i, site] of sites.entries()) {
    if (i === 0 || i > 3) continue;
    s.overpass([0, site.y + 15.67, site.z - 3.351], g => {
      truss(s, g, [-41, 0, 0], 82, 2.861, 19);
      s.moving(
        g,
        [0, 1.3, 0],
        wagon => {
          s.block([0, 1.278, 0], [5.31, 2.184, 3.237], shell, wagon);
          for (const x of pair) s.drum([x * 1.746, 0.218, 1.72], 0.613, 0.613, 0.329, 8, plate, wagon).rotation.x = Math.PI / 2;
          for (let j = -1; j <= 1; j++) s.gem([j * 1.485, 2.716, 0], [0.973, 1.487, 0.92], i % 2 ? north : south, wagon);
        },
        (wagon, t) => {
          wagon.position.x = 35 * Math.sin(t * 0.221 + i * 2.43);
        },
      );
    });
  }
};
