import { intakePaths, intakeReservoir } from './intakeLayout';

const ridges = [
  { x: -78.3, z: -29.8, rx: 14.9, rz: 19.8, y: 27.8, phase: .25 },
  { x: -66.7, z: -44.3, rx: 17.3, rz: 15.4, y: 33.8, phase: 1.82 },
  { x: -53.4, z: -38.8, rx: 12.4, rz: 13.8, y: 22.5, phase: 2.58 },
  { x: -77.6, z: -6.8, rx: 13.2, rz: 17.2, y: 19.1, phase: 4.12 },
  { x: -60.75, z: -.73, rx: 13.15, rz: 12.3, y: 12.5, phase: 5.39 },
];

const pads = [
  { x: -40.95, z: 3.2, w: 11.8, d: 11.15, y: 2.45, skirt: 3.6 },
  { x: -47.16, z: -4.77, w: 6.15, d: 5.32, y: 5.72, skirt: 2.6 },
  { x: -58, z: -20.75, w: 25.75, d: 17.55, y: 12.8, skirt: 3.8 },
  { x: -45.35, z: -21.65, w: 5.15, d: 6.95, y: 12.8, skirt: 3.3 },
  { x: -72.4, z: -15.5, w: 12.15, d: 8.40, y: 12.8, skirt: 3.1 },
];

function smooth(from: number, to: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

const lanes = Object.values(intakePaths).flatMap((path) => path.slice(1).map((b, i) => {
  const a = path[i], dx = b.x - a.x, dz = b.z - a.z;
  return { a, b, dx, dz, lengthSquared: dx * dx + dz * dz };
}));

function track(x: number, z: number, base: number) {
  let distance = Infinity, elevation = base;
  for (const { a, b, dx, dz, lengthSquared } of lanes) {
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared));
    const gap = Math.hypot(x - a.x - dx * along, z - a.z - dz * along);
    if (gap >= distance) continue;
    distance = gap;
    elevation = a.y + (b.y - a.y) * along;
  }
  return base + (elevation - base) * (1 - smooth(3.25, 6.25, distance));
}

export function modifyIntakeTerrain(x: number, z: number, base: number) {
  if (x > -24 || x < -97 || z < -65 || z > 23.65) return base;
  let height = base;
  for (const ridge of ridges) {
    const dx = Math.abs((x - ridge.x) / ridge.rx + .044 * Math.sin(.46 * z + ridge.phase));
    const dz = Math.abs((z - ridge.z) / ridge.rz);
    const edge = Math.max(dx, dz) * .78 + Math.hypot(dx, dz) * .22;
    const shelf = .29 * (1 - smooth(.41, 1, edge)) + .43 * (1 - smooth(.31, .75, edge)) + .28 * (1 - smooth(.14, .44, edge));
    height = Math.max(height, ridge.y * shelf);
  }
  for (const pad of pads) {
    const gap = Math.hypot(Math.max(0, Math.abs(x - pad.x) - pad.w / 2), Math.max(0, Math.abs(z - pad.z) - pad.d / 2));
    height += (pad.y - height) * (1 - smooth(0, pad.skirt, gap));
  }
  height = track(x, z, height);
  const tailrace = Math.max(Math.abs(x + 58.25) / 4.22, Math.abs(z + 13.56) / 1.53);
  height += (Math.min(height, 5.82) - height) * (1 - smooth(.67, 1.18, tailrace));
  const { x: cx, z: cz, w, d } = intakeReservoir;
  const inBasin = Math.max(Math.abs(x - cx) / (w / 2 - .20), Math.abs(z - cz) / (d / 2 - .17));
  return height + (10.8 - height) * (1 - smooth(.77, 1.10, inBasin));
}
