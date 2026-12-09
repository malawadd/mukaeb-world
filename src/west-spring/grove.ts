import { hash } from '../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument } from '../free-roam/sim/types';
import { citrusSurface, flowerSpray, palmSurface, plantMesh, rosette, shrubby } from './foliage';
import type { SurfaceArt } from './renderers/surfaceArt';

type SurfaceAt = (x: number, z: number) => number;
type Bed = { id: string; x: number; z: number; w: number; d: number; orchard?: boolean };
type Tree = { id: string; x: number; z: number; y: number; h: number; palm: boolean };

const limestone = 0xdbac79;
const sandstone = 0xbf8b58;
const bark = 0x87613f;
const planterSortLift = .27;

const orchardBeds: readonly Bed[] = [
  { id: 'orchard-west', x: 22.45, z: -19.7, w: 2.55, d: 8.55, orchard: true },
  { id: 'orchard-east', x: 31.7, z: -20.5, w: 5.0, d: 10.25, orchard: true },
];

const gardenBeds: readonly Bed[] = [
  { id: 'garden-cress', x: -22.6, z: 3.1, w: 4.0, d: 4.2 },
  { id: 'garden-greens', x: -22.85, z: 8.2, w: 4.1, d: 4.8 },
  { id: 'garden-herbs', x: -22.1, z: 13.2, w: 4.35, d: 4.6 },
  { id: 'garden-perfume', x: -20.4, z: 17.75, w: 4.5, d: 3.65 },
  { id: 'garden-gate-west', x: -10.85, z: 27.0, w: 5.7, d: 2.45 },
  { id: 'garden-gate-east', x: 9.26, z: 27.0, w: 3.55, d: 2.45 },
  { id: 'garden-fig-east', x: 28.4, z: 15.4, w: 3.65, d: 6.6 },
];

const shoreBeds: readonly Bed[] = [
  { id: 'west-cascade-bank', x: -26.45, z: -7.2, w: 4.05, d: 3.7 },
  { id: 'west-gallery-bank-north', x: -26.69, z: -2.85, w: 4.90, d: 4.62 },
  { id: 'west-gallery-bank-middle', x: -26.24, z: 1.95, w: 4.25, d: 4.67 },
  { id: 'west-gallery-bank-south', x: -26.52, z: 6.61, w: 4.69, d: 4.55 },
  { id: 'west-gallery-bank-corner', x: -25.6, z: 11.16, w: 3.18, d: 4.47 },
  { id: 'east-bluff-foot', x: 19.80, z: -4.85, w: 1.48, d: 2.6 },
  { id: 'east-bluff-shelf', x: 21.39, z: -3.41, w: 1.84, d: 3.58 },
  { id: 'east-shore-bank-north', x: 20.1, z: -.58, w: 2.64, d: 3.0 },
  { id: 'east-shore-bank-middle', x: 20.45, z: 2.68, w: 3.44, d: 3.44 },
  { id: 'east-shore-bank-south', x: 20.1, z: 5.76, w: 2.82, d: 2.68 },
  { id: 'east-workyard-border', x: 23.94, z: 11.07, w: 2.26, d: 1.83 },
  { id: 'market-end-garden', x: 18.93, z: 51.1, w: 3.35, d: 2.48 },
];

const villageBeds: readonly Bed[] = [
  { id: 'village-arbor-north', x: -8.45, z: 36.85, w: 2.7, d: 5.05 },
  { id: 'arrivals-herbs', x: -7.76, z: 32.55, w: 2.0, d: 1.83 },
  { id: 'guest-wall-blooms', x: -14.18, z: 36.13, w: 1.39, d: 3.16 },
  { id: 'guest-wall-spice', x: -14.18, z: 47.75, w: 1.37, d: 3.48 },
  { id: 'village-arbor-south', x: -9.5, z: 48.65, w: 3.68, d: 5.88 },
  { id: 'roadside-flowers', x: -7.62, z: 53.75, w: 2.07, d: 2.43 },
  { id: 'market-front-blooms', x: 7.85, z: 36.95, w: 1.5, d: 3.45 },
  { id: 'market-arbor', x: 9.86, z: 49.56, w: 2.32, d: 2.57 },
];

const allBeds = [...orchardBeds, ...gardenBeds, ...shoreBeds, ...villageBeds];
const palmSites = [
  ['gate-west', -9.5, 26.45, 7.4],
  ['gate-east', 9.5, 26.45, 8.15],
  ['garden-north', -23.65, 1.1, 7.2],
  ['garden-south', -20.45, 17.2, 6.95],
  ['garden-edge', -24.7, 12.2, 6.4],
  ['gallery-north', -26.9, -6.55, 8.15],
  ['gallery-mid', -27.11, 2.55, 7.3],
  ['gallery-south', -27.22, 7.45, 8.4],
  ['east-bluff', 21.50, -4.1, 6.8],
  ['east-yard', 28.7, 16.7, 7.5],
  ['east-frame', 28.6, 8.65, 7],
  ['orchard-back', 33.6, -24.15, 8.5],
  ['orchard-arrival', 21.1, -12.35, 7],
  ['guesthouse-date-palm', -20.9, 46.35, 8.9],
  ['roadside-approach', -7.68, 53.45, 7.65],
  ['market-arbor', 9.86, 49.61, 8.6],
] as const;

const orchardSites = [
  ['west-north', 22.25, -22.5, 3.95],
  ['west-center', 22.30, -19.3, 4.25],
  ['west-south', 22.2, -16.25, 3.65],
  ['east-north', 30.75, -22.35, 4.3],
  ['east-center', 31.7, -18.3, 4.45],
  ['east-south', 31.35, -16.2, 4.0],
  ['east-edge', 33.15, -19.85, 3.5],
  ['east-yard', 28.6, 14.15, 3.6],
  ['market-end', 19.2, 51.12, 4.2],
  ['village-arbor-north', -8.68, 35.94, 4.8],
  ['village-arbor-south', -9.92, 48.71, 5.35],
] as const;

const cascadeBanks = [
  [-12.4, -12.55, 1.65], [-11.6, -14.72, 1.75], [-13.46, -15.7, 1.50],
  [-10.5, -17.65, 1.35], [10.95, -12.92, 1.81], [11.94, -15.07, 1.64],
  [12.83, -16.80, 1.70], [8.7, -19.8, 1.3], [-8.3, -20.15, 1.25],
] as const;

function heights(bed: Bed, surfaceAt: SurfaceAt) {
  const { x, z, w, d } = bed;
  const samples = [-1, 0, 1].flatMap((u) => [-1, 0, 1].map((v) => surfaceAt(x + u * w * .5, z + v * d * .5)));
  return { floor: Math.min(...samples) - .09, rim: Math.max(...samples) + .36 };
}

function plantedTrees(surfaceAt: SurfaceAt): Tree[] {
  function root(x: number, z: number) {
    const bed = allBeds.find(({ x: px, z: pz, w, d }) => Math.abs(px - x) < w / 2 - .14 && Math.abs(pz - z) < d / 2 - .14);
    return bed ? heights(bed, surfaceAt).rim - .12 : surfaceAt(x, z);
  }
  return [
    ...palmSites.map(([id, x, z, h]) => ({ id: `spring-palm-${id}`, x, z, y: root(x, z), h, palm: true })),
    ...orchardSites.map(([id, x, z, h]) => ({ id: `spring-fruit-${id}`, x, z, y: root(x, z), h, palm: false })),
  ];
}

function planterWall(bed: Bed, surfaceAt: SurfaceAt): PropGroup {
  const { id, x, z, w, d, orchard } = bed;
  const { floor, rim } = heights(bed, surfaceAt);
  const boxes = [
    craft(x, floor, z, w, rim - floor - .145, d, sandstone, 'brick', 'dressed'),
    craft(x, rim - .16, z, w + .11, .145, d + .11, limestone, 'stone', 'dressed'),
    craft(x, rim - .02, z, w - .43, .022, d - .42, 0x6e613d, 'stone', 'dressed'),
  ];
  if (orchard) boxes.push(craft(x + w * .32, rim + .005, z, .23, .042, d - .6, 0x579284, 'water'));
  return { id: `spring-${id}`, x, y: rim, z, boxes };
}

function herbBed(bed: Bed, index: number, surfaceAt: SurfaceAt): SurfaceArt {
  const { id, x, z, w, d, orchard } = bed;
  const y = heights(bed, surfaceAt).rim - .017;
  const mesh = plantMesh(`spring-plants-${id}`);
  const rows = orchard ? 2 : 3;
  const count = Math.ceil((d - .72) / (orchard ? 1.24 : .77));
  for (let row = 0; row < rows; row++) {
    const width = (w - .82) / rows;
    const px = x + (row - (rows - 1) * .5) * width;
    for (let item = 0; item < count; item++) {
      const gap = (d - .79) / count, pz = z - d / 2 + .38 + (item + .51) * gap;
      const seed = index * 107 + row * 73 + item * 17;
      const lift = .25 + hash(index + row, item, 180) * (orchard ? .15 : .30);
      rosette(mesh, { x: px + (hash(seed, 31) - .5) * width * .12, y, z: pz },
        Math.min(width * .95, gap * .95), lift, seed, !orchard && (index + row + item) % 5 === 0);
    }
  }
  return mesh.finish({ x, y: y + planterSortLift, z }, false);
}

function shoreBank(bed: Bed, index: number, surfaceAt: SurfaceAt): SurfaceArt {
  const { id, x, z, w, d } = bed;
  const y = heights(bed, surfaceAt).rim - .03;
  const mesh = plantMesh(`spring-plants-${id}`);
  const columns = w > 2.9 ? 2 : 1, rows = d > 3.95 ? 4 : 3;
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const seed = row + column * rows, width = (w - .48) / columns, depth = (d - .43) / rows;
    const px = x - w / 2 + .24 + width * (column + .39 + hash(index, seed, 603) * .21);
    const pz = z - d / 2 + .215 + depth * (row + .37 + hash(index, seed, 16) * .23);
    const h = .42 + hash(index, seed, 149) * .55;
    shrubby(mesh, { x: px, y, z: pz }, width * 1.07, depth * 1.1, h, index * 13 + seed);
  }
  return mesh.finish({ x, y: y + planterSortLift, z }, false);
}

function villageFlowers(bed: Bed, index: number, surfaceAt: SurfaceAt): SurfaceArt {
  const { id, x, z, w, d } = bed;
  const y = heights(bed, surfaceAt).rim - .03;
  const mesh = plantMesh(`spring-blooms-${id}`);
  const rows = Math.ceil(d / .9), columns = w > 2.2 ? 2 : 1;
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const across = (w - .25) / columns;
    const u = x - w / 2 + .125 + across * (col + .5 + (hash(row, col, index) - .5) * .3);
    const v = z - d / 2 + .35 + (d - .66) * (row + .5) / rows;
    const at = { x: u, y, z: v }, seed = index * 31 + row * 7 + col * 19;
    const h = .49 + hash(index, row, col) * .34;
    shrubby(mesh, at, Math.min(1.35, across) * .99, .85, h, seed);
    flowerSpray(mesh, { ...at, y: y + h * .41 }, across * .58, h * .77, seed);
  }
  return mesh.finish({ x, y: y + planterSortLift, z }, false);
}

function streetSeatFlowers(): SurfaceArt[] {
  return [37.7, 49.4].map((z, index) => {
    const mesh = plantMesh(`spring-seat-flowers-${index}`);
    const x = -6.26, y = .929;
    for (let row = 0; row < 6; row++) {
      const pz = z + (row - 2.5) * .61;
      const seed = row * 7 + index * 39;
      const at = { x: x + (hash(row, index, 21) - .5) * .16, y, z: pz };
      if (row % 2) shrubby(mesh, at, .70, .59, .43, seed);
      else rosette(mesh, at, .76, .55, seed);
      flowerSpray(mesh, { ...at, y: y + .25 }, .72, .33 + hash(row, index, 9) * .18, seed);
    }
    return mesh.finish({ x: -5.8, y: y + planterSortLift, z }, false);
  });
}

function cascadeBrush(surfaceAt: SurfaceAt): SurfaceArt[] {
  return cascadeBanks.map(([x, z, span], index) => {
    const mesh = plantMesh(`spring-cascade-plant-${index}`);
    const y = surfaceAt(x, z) - .13;
    shrubby(mesh, { x, y, z }, span * 1.23, span * .93, span * .56, index * 53 + 7);
    for (const wing of [-1, 1]) {
      const u = x + wing * span * .47, v = z + span * .31;
      rosette(mesh, { x: u, y: surfaceAt(u, v) - .02, z: v }, span * .62, span * .41, index * 97 + wing);
    }
    return mesh.finish({ x, y, z }, false);
  });
}

function waterVines(): SurfaceArt[] {
  const ledges = [[-6.6, 9.74, -9.98, 1.45], [6.75, 9.74, -9.98, 1.57],
    [-5.3, 20.46, -18.65, 1.35], [2.74, 20.46, -18.65, 1.17]] as const;
  return ledges.map(([x, y, z, width], index) => {
    const mesh = plantMesh(`spring-water-vines-${index}`);
    shrubby(mesh, { x, y: y - .09, z: z - .16 }, width * 1.35, .86, .45, index + 27);
    for (let strand = 0; strand < 4; strand++) {
      const start = x + (strand - 1.5) * width * .33;
      const length = 1.08 + hash(index, strand, 21) * 1.06;
      const points = Array.from({ length: 5 }, (_, step) => ({
        x: start + Math.sin(step * 1.17 + strand * .91 + index) * (.09 + step * .023),
        z: z + .29 + Math.min(.39, step * .15),
        y: y - length * step / 4,
        radius: .043 - step * .006,
      }));
      mesh.stem(points, 4, 0x657037, strand + index * 13);
      for (let step = 1; step < points.length; step++) {
        const point = points[step];
        const sign = (strand + step) % 2 ? 1 : -1;
        mesh.blade(point, { x: point.x + sign * (.22 + hash(index, step, strand) * .09),
          y: point.y - .15, z: point.z + .056 }, .12, .08, step % 3 ? 0xa1aa48 : 0x6d943b);
      }
    }
    return mesh.finish({ x, y: y - .7, z }, false);
  });
}

export function westSpringGroveArt(surfaceAt: SurfaceAt): readonly PropGroup[] {
  return allBeds.map((bed) => planterWall(bed, surfaceAt));
}

export function westSpringGroveSurfaces(surfaceAt: SurfaceAt): readonly SurfaceArt[] {
  return [
    ...[...orchardBeds, ...gardenBeds].map((bed, index) => herbBed(bed, index, surfaceAt)),
    ...shoreBeds.map((bed, index) => shoreBank(bed, index, surfaceAt)),
    ...villageBeds.map((bed, index) => villageFlowers(bed, index, surfaceAt)),
    ...streetSeatFlowers(),
    ...plantedTrees(surfaceAt).map((tree, index) => tree.palm ? palmSurface(tree, index) : citrusSurface(tree, index)),
    ...cascadeBrush(surfaceAt),
    ...waterVines(),
  ];
}

export function westSpringGroveSolids(surfaceAt: SurfaceAt): readonly Monument[] {
  return [
    ...allBeds.map((bed) => {
      const { floor, rim } = heights(bed, surfaceAt);
      return { ...bed, id: `spring-${bed.id}`, y: floor, h: rim - floor, kind: 'wall' as const, color: sandstone };
    }),
    ...plantedTrees(surfaceAt).map((tree) => ({
      ...tree, w: tree.palm ? .52 : tree.h * .11, d: tree.palm ? .52 : tree.h * .10, kind: 'trim' as const, color: bark,
    })),
  ];
}
