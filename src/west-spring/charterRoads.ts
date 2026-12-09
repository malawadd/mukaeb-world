import { paving } from './courtPaths';

const point = (x: number, z: number) => ({ x, z });

export const charterRoads = [
  ...paving('west-reed-road', [point(0, 56.9), point(-16, 56.5), point(-33, 57.5), point(-44, 57.5)], 6.1, .024, 2.2),
  ...paving('reed-to-gorge', [point(-49, 57.5), point(-46, 46), point(-39, 29), point(-32, 21.5), point(-29.5, 17.2)], 5.35, .018, 2.2),
  ...paving('kiln-street', [point(52, 26.5), point(63, 26.5), point(75, 26.5), point(88, 23.7), point(100, 24.5)], 7.3, .027, 2.2),
  ...paving('kiln-forecourt-road', [point(87, 24.5), point(87, 37), point(90, 48), point(88, 57), point(79, 61)], 6.25, .018, 1.9),
  ...paving('grower-road', [point(73.5, 26.5), point(76.5, 16), point(76, 8)], 6.4, .012, 2.2),
  ...paving('signal-service-road', [point(100, 24.5), point(106, 12.5), point(106, -7.5), point(103, -22), point(99, -29), point(96, -48)], 5.5, .011, 2.1),
  ...paving('signal-climb', [point(91, -11), point(88, -18), point(92, -30), point(96, -42), point(96, -49.3)], 5.1, .021, 2.1),
  ...paving('southern-caravan-road', [point(0, 81.9), point(0, 96), point(0, 113), point(0, 130.7)], 8.7, .028, 2.6),
  ...paving('southern-load-lane', [point(14.9, 56.8), point(15, 69), point(14.5, 83), point(12, 96), point(3.8, 105)], 6.7, .011, 2.2),
  ...paving('spare-harness-lane', [point(0, 104), point(-9.5, 104), point(-19.2, 100.2)], 5.75, .016, 1.9),
];
