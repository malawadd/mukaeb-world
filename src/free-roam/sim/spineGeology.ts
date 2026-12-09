import type { Point } from './types';

type FormationKind = 'mesa' | 'fin' | 'dune';
type Formation = {
  x: number; z: number; span: number; depth: number; top: number; cosine: number; sine: number;
  width: number; phase: number; kind: FormationKind;
};

function rock(x: number, z: number, span: number, depth: number, top: number, angle: number, kind: FormationKind): Formation {
  return { x, z, span, depth, top, cosine: Math.cos(angle), sine: Math.sin(angle),
    width: Math.max(span, depth) * 1.18, phase: x * .037 - z * .048, kind };
}

const formations = [
  rock(-72, -11, 37, 26, 10, -.4, 'dune'),
  rock(-138, 5, 31, 66, 19, -.25, 'fin'),
  rock(-154, -26, 50, 19, 23, -.75, 'mesa'),
  rock(-56, -105, 63, 40, 30, -.46, 'mesa'),
  rock(-67, -150, 28, 19, 38, .36, 'fin'),
  rock(6, -125, 46, 46, 29, .31, 'mesa'),
  rock(-16, -72, 38, 14, 19, -.62, 'fin'),
  rock(25, -104, 37, 16, 18, .55, 'fin'),
  rock(102, -43, 49, 31, 17, .43, 'mesa'),
  rock(155, -57, 28, 50, 34, .24, 'mesa'),
  rock(155, -6, 23, 62, 20, -.68, 'fin'),
  rock(105, -141, 56, 35, 44, -.23, 'mesa'),
  rock(97, -146, 21, 13, 45, -.56, 'fin'),
  rock(139, -149, 26, 25, 51.5, .32, 'mesa'),
  rock(162, -154, 14, 27, 48, -.37, 'fin'),
  rock(-145, -108, 37, 42, 39, -.38, 'mesa'),
  rock(-162, -110, 19, 49, 37, -.52, 'fin'),
  rock(-140, 112, 47, 46, 36, .19, 'mesa'),
  rock(-153, 113, 16, 37, 34, -.56, 'fin'),
  rock(-61, 69, 41, 26, 11, .42, 'dune'),
  rock(-16, 86, 42, 26, 10, -.43, 'dune'),
  rock(9, 86, 36, 45, 13, .23, 'dune'),
  rock(120, 91, 29, 44, 13, .57, 'dune'),
  rock(156, 141, 22, 46, 24, -.48, 'fin'),
  rock(180, 57, 23, 44, 15, .25, 'mesa'),
] as const;

type WashLeg = { from: Point; dx: number; dz: number; length: number; width: number; left: number; right: number; back: number; front: number };

function wash(width: number, path: readonly (readonly [number, number])[]): readonly WashLeg[] {
  return path.slice(1).map(([x, z], index) => {
    const [fromX, fromZ] = path[index];
    const dx = x - fromX, dz = z - fromZ;
    return { from: { x: fromX, z: fromZ }, dx, dz, length: dx * dx + dz * dz, width,
      left: Math.min(x, fromX) - width, right: Math.max(x, fromX) + width,
      back: Math.min(z, fromZ) - width, front: Math.max(z, fromZ) + width };
  });
}

const washes = [
  ...wash(9, [[-177, -93], [-157, -65], [-143, -45], [-133, -14], [-119, 5], [-131, 22], [-147, 49], [-150, 62]]),
  ...wash(9, [[-100, -169], [-78, -151], [-91, -122], [-76, -94], [-53, -73], [-32, -59], [-20, -36]]),
  ...wash(11, [[18, 145], [23, 125], [44, 109], [40, 91], [24, 72], [19, 46]]),
  ...wash(8, [[175, -143], [165, -122], [174, -97], [160, -68], [178, -42], [174, -12]]),
];

function smooth(min: number, max: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export function washInfluence(x: number, z: number) {
  let weight = 0;
  for (const { from, dx, dz, length, width, left, right, back, front } of washes) {
    if (x < left || x > right || z < back || z > front) continue;
    const t = Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / length));
    const distance = Math.hypot(x - from.x - t * dx, z - from.z - t * dz);
    weight = Math.max(weight, 1 - smooth(width * .24, width, distance));
  }
  return weight;
}

function margin(u: number, v: number, facets: number) {
  return Math.hypot(u, v) * (1 - facets) + Math.max(Math.abs(u), Math.abs(v)) * facets;
}

function formationHeight(x: number, z: number, formation: Formation) {
  const dx = x - formation.x, dz = z - formation.z;
  if (dx * dx + dz * dz > formation.width * formation.width) return 0;
  const { span, depth, cosine, sine, phase, top, kind } = formation;
  const u = (dx * cosine - dz * sine) / span, v = (dx * sine + dz * cosine) / depth;
  if (kind === 'dune') {
    const shoulder = u + .14 * Math.sin(v * 4 + phase);
    return top * (1 - smooth(.09, 1, margin(shoulder, v, .14)));
  }
  const fractures = Math.sin(v * 12 + phase) * .074 + Math.sin(v * 31 + phase * 2) * .034;
  const a = u + fractures + .068 * Math.sin(v * 5), b = v + .083 * Math.sin(u * 6 + phase);
  const facets = kind === 'fin' ? .62 : .49;
  const base = margin(a, b, facets * .65);
  if (base > 1.1) return 0;
  const ledge = margin((a + .036) * 1.13, (b - .06) * 1.09, facets);
  const crown = margin((a - .069) * 1.28, (b + .076) * 1.16, facets);
  const toe = .22 * (1 - smooth(.54, 1, base));
  const lower = .23 * (1 - smooth(.53, .72, ledge));
  const shoulder = .30 * (1 - smooth(.36, .54, crown));
  const cap = .25 * (1 - smooth(.15, .34, crown));
  return top * (toe + lower + shoulder + cap);
}

export function spineGeology(x: number, z: number, legacy: number) {
  let elevation = legacy * .7;
  for (const formation of formations) elevation = Math.max(elevation, formationHeight(x, z, formation));
  const wash = washInfluence(x, z);
  return elevation - Math.min(elevation, 1.6 + elevation * .19) * wash * .78;
}
