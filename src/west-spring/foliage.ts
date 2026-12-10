import { hash, shade } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';

const fullTurn = Math.PI * 2;
const wood = 0x936843;
const olive = 0x408251;
const darkLeaf = 0x194e43;
const leaf = 0x48a552;
const freshLeaf = 0x85bf4e;
const youngLeaf = 0xbad959;
const treeSortLift = .27;

type Tree = Position & { id: string; h: number };
type Ring = Position & { radius: number };
type Triangle = readonly [Position, Position, Position];

const minus = (a: Position, b: Position): Position => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: Position, b: Position): Position => ({
  x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x,
});
function unit(a: Position): Position {
  const d = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / d, y: a.y / d, z: a.z / d };
}

export function plantMesh(id: string) {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];

  function points(items: readonly Position[]) {
    const start = vertices.length;
    vertices.push(...items);
    return items.map((_, index) => start + index);
  }

  function face(a: number, b: number, c: number, color: number) {
    indices.push(a, b, c);
    faceColors.push(color);
  }

  function strip(lower: readonly number[], upper: readonly number[], fill: (side: number) => number) {
    for (let side = 0; side < lower.length; side++) {
      const next = (side + 1) % lower.length, color = fill(side);
      face(lower[side], lower[next], upper[side], color);
      face(upper[side], lower[next], upper[next], color);
    }
  }

  function stem(rings: readonly Ring[], sides: number, color: number, seed: number) {
    const base = unit(minus(rings.at(-1)!, rings[0]));
    const helper = Math.abs(base.y) > .9 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
    const u = unit(cross(base, helper)), v = cross(base, u);
    const outlines = rings.map(({ x, y, z, radius }) => points(Array.from({ length: sides }, (_, side) => {
      const angle = side * fullTurn / sides;
      const a = Math.cos(angle) * radius, b = Math.sin(angle) * radius;
      return { x: x + u.x * a + v.x * b, y: y + u.y * a + v.y * b, z: z + u.z * a + v.z * b };
    })));
    for (let section = 1; section < outlines.length; section++) {
      strip(outlines[section - 1], outlines[section], (side) =>
        shade(color, .89 + hash(side, seed, 73) * .19 + section % 2 * .055));
    }
  }

  function pod(at: Position, dimensions: Position, sides: number, color: number, seed: number, detail = true) {
    const { x, y, z } = at, { x: rx, y: ry, z: rz } = dimensions;
    const bands = detail ? [-.53, .15, .62] : [-.22, .39];
    const outlines = bands.map((height, row) => points(Array.from({ length: sides }, (_, side) => {
      const angle = side * fullTurn / sides + hash(seed, 8) * .31 + row * .17;
      const rim = Math.sqrt(1 - height * height) * (.87 + hash(seed, side + row * sides, 81) * .22);
      return { x: x + Math.cos(angle) * rx * rim, z: z - Math.sin(angle) * rz * rim,
        y: y + ry * (height + (hash(seed, side + row, 22) - .5) * .17) };
    })));
    const [bottom, top] = points([{ x, y: y - ry * .91, z }, { x: x + rx * .11, y: y + ry * .96, z: z - rz * .12 }]);
    const lower = outlines[0], upper = outlines.at(-1)!;
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      face(lower[next], lower[side], bottom, shade(color, .81));
      face(upper[side], upper[next], top, shade(color, 1.04 + hash(seed, side, 34) * .10));
    }
    for (let row = 1; row < outlines.length; row++) {
      strip(outlines[row - 1], outlines[row], (side) => shade(color, .90 + row * .035 + hash(seed, side, 93) * .12));
    }
  }

  function blade(start: Position, tip: Position, width: number, curve: number, color: number) {
    const dx = tip.x - start.x, dz = tip.z - start.z, length = Math.hypot(dx, dz) || 1;
    const middle = { x: start.x + dx * .53, y: (start.y + tip.y) * .5 + curve, z: start.z + dz * .53 };
    const left = { x: middle.x - dz * width / length, y: middle.y - .087, z: middle.z + dx * width / length };
    const right = { x: middle.x + dz * width / length, y: middle.y - .12, z: middle.z - dx * width / length };
    const [base, edgeA, spine, edgeB, end] = points([start, left, middle, right, tip]);
    face(base, edgeA, spine, color);
    face(edgeA, end, spine, color);
    face(base, spine, edgeB, shade(color, .88));
    face(edgeB, spine, end, shade(color, .88));
  }

  function triangles(items: readonly Triangle[], color: number) {
    for (const triangle of items) {
      const [a, b, c] = points(triangle);
      face(a, b, c, color);
    }
  }

  function berry({ x, y, z }: Position, radius: number, color: number) {
    const ring = points(Array.from({ length: 5 }, (_, side) => ({
      x: x + Math.cos(side * fullTurn / 5) * radius, y, z: z - Math.sin(side * fullTurn / 5) * radius,
    })));
    const [top, bottom] = points([{ x, y: y + radius * 1.02, z }, { x, y: y - radius * .84, z }]);
    for (let side = 0; side < ring.length; side++) {
      const next = (side + 1) % ring.length;
      face(ring[side], ring[next], top, color);
      face(ring[next], ring[side], bottom, shade(color, .82));
    }
  }

  return { stem, pod, blade, triangles, berry, finish: (sortAt?: Position, castShadow = true): SurfaceArt =>
    ({ id, vertices, indices, faceColors, doubleSided: true, sortAt, castShadow }) };
}

type PlantMesh = ReturnType<typeof plantMesh>;

function frond(mesh: PlantMesh, start: Position, yaw: number, reach: number, lift: number, fall: number, seed: number) {
  const dx = Math.cos(yaw), dz = Math.sin(yaw);
  const sample = (t: number, across = 0): Position => ({
    x: start.x + dx * reach * t - dz * across,
    z: start.z + dz * reach * t + dx * across,
    y: start.y + Math.sin(t * Math.PI * .91) * lift - t * t * fall,
  });
  const spine: Triangle[] = [];
  for (let step = 0; step < 3; step++) {
    const a = step / 3, b = (step + 1) / 3;
    const w = (1 - a) * .067 + .014;
    spine.push([sample(a, -w), sample(a, w), sample(b, -w * .82)],
      [sample(b, -w * .82), sample(a, w), sample(b, w * .82)]);
  }
  mesh.triangles(spine, freshLeaf);
  for (let leafIndex = 0; leafIndex < 5; leafIndex++) {
    const t = .17 + leafIndex * .143;
    const fan = reach * (.18 + .074 * Math.sin(t * Math.PI)) * (1 - t * .63);
    for (const side of [-1, 1]) {
      const branch = t + (side === 1 ? .018 : 0);
      const at = sample(branch, side * .034);
      const end = sample(branch + .15 - t * .07, fan * side * (.86 + hash(seed, leafIndex, side) * .27));
      end.y -= .14 + t * .18;
      const color = (seed + leafIndex) % 4 === 0 ? freshLeaf : leafIndex < 2 ? olive : leaf;
      mesh.blade(at, end, reach * (.032 + .01 * Math.sin(t * Math.PI)), .07, color);
    }
  }
  mesh.blade(sample(.76), sample(1.02), reach * .074, .047, freshLeaf);
}

export function palmSurface(tree: Tree, seed: number) {
  const { x, y, z, h, id } = tree;
  const mesh = plantMesh(id);
  const dx = (hash(seed, 12) - .5) * h * .19, dz = (hash(seed, 82) - .5) * h * .16;
  const rings = Array.from({ length: 11 }, (_, step): Ring => {
    const t = step / 10;
    const taper = .238 - t * .095;
    const collar = step === 0 ? .10 : step > 8 ? .065 : step % 2 ? .023 : .002;
    return { x: x + dx * t * t, y: y - .055 + h * t, z: z + dz * t * t, radius: taper + collar };
  });
  mesh.stem(rings, 6, wood, seed);
  const head = rings.at(-1)!;
  mesh.pod(head, { x: .40, y: .67, z: .36 }, 7, 0x65713c, seed, false);
  for (let i = 0; i < 8; i++) {
    const yaw = i * fullTurn / 8 + hash(seed, i, 19) * .38;
    const reach = h * (.419 + hash(seed, i, 26) * .089);
    frond(mesh, { ...head, y: head.y + (i % 3 - 1) * .13 }, yaw, reach, h * .12, h * (.17 + (i % 3) * .024), seed + i);
  }
  for (let i = 0; i < 4; i++) {
    const yaw = i * fullTurn / 4 + .58, reach = h * (.20 + i * .024);
    const tip = { x: head.x + Math.cos(yaw) * reach, y: head.y + h * .18, z: head.z + Math.sin(yaw) * reach };
    mesh.blade({ ...head, y: head.y + .13 }, tip, reach * .14, h * .08, i % 2 ? freshLeaf : youngLeaf);
  }
  return mesh.finish({ ...tree, y: y + treeSortLift });
}

export function citrusSurface(tree: Tree, seed: number) {
  const { x, y, z, h, id } = tree, mesh = plantMesh(id);
  const fork = { x: x + .12, y: y + h * .44, z: z + .07, radius: h * .041 };
  mesh.stem([{ x, y: y - .055, z, radius: h * .069 },
    { x: x + .04, y: y + h * .28, z: z - .06, radius: h * .055 }, fork], 7, wood, seed);
  mesh.pod({ x, y: y + h * .68, z }, { x: h * .39, y: h * .27, z: h * .40 }, 6, darkLeaf, seed);
  for (let limb = 0; limb < 6; limb++) {
    const turn = limb * fullTurn / 6 + hash(seed, limb, 90) * .46;
    const radius = h * (.20 + hash(seed, limb, 103) * .18);
    const dx = Math.cos(turn), dz = Math.sin(turn);
    const crown = { x: x + dx * radius, y: y + h * (.69 + hash(seed, limb, 13) * .17), z: z + dz * radius };
    const spread = h * (.22 + hash(seed, limb, 11) * .10);
    mesh.stem([fork, { x: crown.x - dx * .25, y: crown.y - .24, z: crown.z - dz * .25, radius: .047 }], 5, wood, seed + limb);
    mesh.pod(crown, { x: spread, y: spread * .76, z: spread * .91 }, 6, limb % 3 ? olive : leaf, seed * 7 + limb);
    const spray = { x: crown.x + dx * spread * .35, y: crown.y + spread * .42, z: crown.z + dz * spread * .34 };
    mesh.pod(spray, { x: spread * .66, y: spread * .50, z: spread * .69 }, 5, limb % 3 ? freshLeaf : youngLeaf, seed * 9 + limb, false);
    for (let fruit = 0; fruit < (limb % 2 ? 2 : 3); fruit++) {
      const angle = turn + (fruit - 1) * .68;
      const r = .062 + hash(seed, limb * 3 + fruit, 78) * .033;
      const at = { x: crown.x + Math.cos(angle) * spread * .87, y: crown.y - spread * (.31 + fruit * .052),
        z: crown.z + Math.sin(angle) * spread * .76 };
      mesh.berry(at, r, fruit % 2 ? 0xf1bd41 : 0xdf972d);
    }
  }
  mesh.pod({ x: x - .22, y: y + h * .97, z: z - .19 },
    { x: h * .27, y: h * .20, z: h * .25 }, 7, freshLeaf, seed + 187);
  return mesh.finish({ ...tree, y: y + treeSortLift });
}

export function rosette(mesh: PlantMesh, at: Position, width: number, height: number, seed: number, flowers = false) {
  for (let i = 0; i < 5; i++) {
    const turn = i * fullTurn / 5 + hash(seed, i, 13) * .47;
    const reach = width * (.30 + hash(seed, i, 39) * .27);
    const hue = i % 3 === 0 ? freshLeaf : i % 2 ? leaf : olive;
    mesh.blade(at, { x: at.x + Math.cos(turn) * reach, y: at.y + height * (.38 + hash(seed, i, 27) * .71),
      z: at.z + Math.sin(turn) * reach }, width * (.12 + hash(seed, i, 43) * .077), height * .48, hue);
  }
  if (flowers) mesh.berry({ ...at, y: at.y + height * .91 }, .062, 0xe1bc63);
}

const blossoms = [0xd85877, 0xee855b, 0xf6c55e, 0xe8a05f, 0xcd6f8b] as const;

export function flowerSpray(mesh: PlantMesh, at: Position, width: number, h: number, seed: number) {
  for (let stem = 0; stem < 3; stem++) {
    const stemAngle = stem * fullTurn / 3 + hash(seed, stem, 87) * .5;
    const top = { x: at.x + Math.cos(stemAngle) * width * .28, y: at.y + h * (.66 + hash(seed, stem, 5) * .44),
      z: at.z + Math.sin(stemAngle) * width * .29 };
    const joint = { x: (at.x + top.x) * .5, y: (at.y + top.y) * .5, z: (at.z + top.z) * .5 };
    mesh.stem([{ ...at, radius: .018 }, { ...joint, radius: .016 }, { ...top, radius: .011 }], 3, leaf, seed + stem);
    mesh.blade(joint, { x: joint.x + Math.sin(stemAngle) * .20, y: joint.y + .13,
      z: joint.z - Math.cos(stemAngle) * .21 }, .074, .061, freshLeaf);
    const color = blossoms[(seed + stem) % blossoms.length];
    const spread = .103 + hash(seed, stem, 21) * .054;
    for (let petal = 0; petal < 5; petal++) {
      const yaw = petal * fullTurn / 5 + stemAngle;
      mesh.blade(top, { x: top.x + Math.cos(yaw) * spread, y: top.y + .048 + petal % 2 * .031,
        z: top.z + Math.sin(yaw) * spread }, spread * .43, .064, petal % 2 ? color : shade(color, 1.08));
    }
  }
}

export function shrubby(mesh: PlantMesh, at: Position, width: number, depth: number, h: number, seed: number) {
  mesh.pod({ ...at, y: at.y + h * .35 }, { x: width * .40, y: h * .46, z: depth * .45 }, 5, darkLeaf, seed, false);
  for (let i = 0; i < 3; i++) {
    const turn = i * fullTurn / 3 + hash(seed, i, 43) * .72;
    const center = { x: at.x + Math.cos(turn) * width * .25, y: at.y + h * (.40 + hash(seed, i, 10) * .27),
      z: at.z + Math.sin(turn) * depth * .24 };
    mesh.pod(center, { x: width * .34, y: h * .41, z: depth * .33 }, 4, i % 2 ? olive : leaf, seed + i, false);
    if (i === 0 && seed % 5 === 0) rosette(mesh, { ...center, y: center.y + h * .24 }, width * .49, h * .32, seed + i, true);
  }
  mesh.pod({ ...at, y: at.y + h * .72 }, { x: width * .28, y: h * .38, z: depth * .27 }, 5, seed % 5 ? freshLeaf : youngLeaf, seed + 5, false);
}
