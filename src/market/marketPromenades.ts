import type { GroundPoint } from '../playground/world';

export type Stop = readonly [x: number, z: number, wait?: number, face?: number];
export type Itinerary = { stops: readonly Stop[]; speed: number; carry?: boolean };
export const stopAt = ([x, z]: Stop): GroundPoint => ({ x, z });

// The first stop is a reserved meeting place. Visitors leave together but return from
// different errands. They wait until their partner reaches the table before speaking.
export const commons = [
  {
    name: 'Tea court', table: true,
    seller: [[3.05, 2.35], [2.8, .15], [2.8, -4.6, 1.2], [1.4, -2], [1.55, 1.6]],
    buyer: [[6.25, 2.35], [8.7, 2], [10, -.4, 1.5], [9.6, 2.6], [7.75, 4.2]],
  },
  {
    name: 'Fountain', table: false,
    seller: [[-1.22, 1.9], [-1.3, .3], [-5.7, -.1, 1.2, -.7], [-1.25, .2]],
    buyer: [[-1.22, 3.95], [-1.2, 5.4], [-4.2, 6.95], [-6.8, 7.94, 1, -2], [-2, 7.25]],
  },
  {
    name: 'Date garden', table: true,
    seller: [[-7.1, 11.4], [-8.99, 11.22], [-9, 8.61, 1.9, 3.1], [-8.98, 11.17]],
    buyer: [[-3.9, 11.4], [-1.84, 11.12], [.65, 10.96], [1.96, 11.75, 1.7, 1.75], [-1.5, 12.6]],
  },
] as const satisfies readonly { name: string; table: boolean; seller: Stop[]; buyer: Stop[] }[];

export const promenades: Itinerary[] = [
  ...commons.flatMap(({ seller, buyer }) => [{ stops: seller, speed: 1.74 }, { stops: buyer, speed: 1.96 }]),
  { speed: 1.88, carry: true, stops: [[-10.8, .75], [-11.8, 4.9], [-11.52, 6.48, 2.4, 1.5],
    [-11.9, 2.7], [-6.28, 1.85, 2.5, 1.4], [-9.95, .9]] },
  { speed: 2.08, stops: [[8.46, -4.8], [4.2, -4.3], [2.95, .04], [4.7, -.4, 1.5, 1.65],
    [4.52, -4.65], [11.86, -5.38], [13.45, -8, 2.9, 3.1], [12, -5.55]] },
  { speed: 1.96, carry: true, stops: [[.4, 17.5], [.4, 12.65], [.15, 6.8], [1.15, 5.5], [5.24, 5.76],
    [8.08, 5.64, 1.5, .85], [1.28, 6.55], [.4, 12]] },
  { speed: 1.85, stops: [[12.55, -23.5], [12.55, -27.7, 3, -1.8], [14.45, -27.7], [14.45, -7.45, 2.8],
    [12.55, -7.45], [12.55, -16, 4, -1.57]] },
  { speed: 1.92, carry: true, stops: [[24, -21.2], [31, -21.2, 2.2], [24, -21.2], [14.6, -21.2, 3, -.65]] },
  { speed: 1.6, stops: [[-22.4, 2], [-32, 2, 1.8], [-40, 2], [-40, -8], [-34, -8, 1.8, 3.14],
    [-40, -8], [-40, 2]] },
  { speed: 1.77, carry: true, stops: [[21, 17.2], [26, 17.4], [31, 19.35, 1.1, 3.14], [38, 20], [41.35, 19],
    [41.35, 14], [40.15, 12.9], [40.15, 6.5], [32, 6.5, 2], [40.15, 6.5], [40.15, 12.9], [41.35, 14],
    [41.35, 19], [38, 20], [30, 19.35], [26.2, 17.45]] },
  { speed: 1.74, stops: [[11, 35.7, 1], [11.5, 24.2], [-11.5, 24.2], [-11.5, 36.95], [-7, 37, 2.1, 3.14],
    [-5, 36.1], [3.5, 36.2], [6, 37, 1, 3.14], [10.5, 37]] },
];
