import { groundHeight } from './terrain';
import type { Monument } from './types';

// The fronts of these wings stop behind the west ramp and both roof decks.
const wings = [
  ['west-lime-house', -45.5, -3.5, 4.3, 7.7, 4.5, 0xd69f73],
  ['west-loom-loft', -39, -3.3, 6.2, 5.35, 3.7, 0xcb9160],
  ['falls-keeper', -26.8, -8.7, 4.2, 8.2, 4.25, 0xb97856],
  ['pennant-loft', -28.05, -2.97, 4.2, 5.25, 3.4, 0xd7a373],
  ['east-terrace-house', -18.2, -2.8, 5.8, 4.6, 4.45, 0xc9885c],
  ['north-windkeeper', -13.1, -9.8, 4.75, 7.8, 4.1, 0xc48865],
  ['weigh-house', -2.4, -6.6, 5.0, 3.95, 4.15, 0xc28860],
  ['cloth-exchange', 10.4, -7.8, 5.1, 4.7, 3.66, 0xd1a478],
] as const;

export const courtWings: readonly Monument[] = wings.map(([id, x, z, w, h, d, color]) =>
  ({ id, x, z, w, h, d, color, y: groundHeight(x, z), kind: 'building' }));
