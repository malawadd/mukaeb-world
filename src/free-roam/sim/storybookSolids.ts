import { groundHeight } from './terrain';
import type { Monument, Zone } from './types';

type Formation = { id: string; x: number; z: number; w: number; d: number; h: number; sink: number };

export const cisternFormations: readonly Formation[] = [
  { id: 'cistern-carved-west', x: 31, z: -59, w: 13.2, d: 16.8, h: 21.6, sink: 1.7 },
  { id: 'cistern-carved-east', x: 66.5, z: -58.8, w: 10.4, d: 13.4, h: 19.3, sink: 1.8 },
  { id: 'cistern-back-cliff', x: 42.3, z: -70, w: 25.1, d: 16.5, h: 25.5, sink: 3.5 },
];

export const ridgeFormations: readonly Formation[] = [
  { id: 'ridge-layered-shoulder', x: 90.7, z: -105.3, w: 11.7, d: 7.9, h: 7.12, sink: .18 },
  { id: 'ridge-west-crag', x: 81.7, z: -126, w: 7.8, d: 11.9, h: 9.3, sink: .61 },
];

type Tower = { id: string; x: number; z: number; h: number; w: number; d: number };

export const cisternTowers: readonly Tower[] = [
  { id: 'cistern-west-tower', x: 38.1, z: -56.7, h: 19.5, w: 6.65, d: 7.2 },
  { id: 'cistern-east-tower', x: 46.6, z: -57.9, h: 22, w: 5.3, d: 7.1 },
];

export function storybookSolid(block: Monument) {
  return block.id.startsWith('storybook-solid:');
}

function solid(id: string, x: number, z: number, w: number, h: number, d: number, y = groundHeight(x, z)): Monument {
  return { id: `storybook-solid:${id}`, kind: 'wall', x, y, z, w, h, d, color: 0 };
}

export const storybookSolids: Record<Zone, readonly Monument[]> = {
  basin: [
    ...[...cisternFormations, ...ridgeFormations].flatMap(({ id, x, z, w, d, h, sink }) =>
      [.77, .64, .52].map((scale, i) => solid(`${id}:${i}`, x, z, w * scale, h / 3, d * scale,
        groundHeight(x, z) - sink + h * i / 3))),
    ...cisternTowers.flatMap(({ id, x, z, h, w, d }) => {
      const y = groundHeight(x, z);
      return [
        solid(`${id}:base`, x, z, w * .92, h * .46 + .62, d * .92, y),
        solid(`${id}:middle`, x, z - .35, w * .79, h * .385, d * .82, y + h * .455),
        solid(`${id}:crest`, x, z - .48, w * .63, h * .12, d * .69, y + h * .83),
      ];
    }),
    solid('spillway', 43, -58.8, 3.4, 14.2, 1.1, .52),
    solid('court-well', -23, 13, 2.1, .93, 1.97),
    solid('east-watch', 68.5, 23, 1.58, 6.45, 1.58),
    solid('ridge-wind-tower', 122.7, -124.6, 1.92, 6.81, 1.78),
    solid('canyon-pool', 47.2, -35.6, 3.3, .49, 3.5),
  ],
  cistern: [],
};
