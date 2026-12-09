import type { CubeArt } from '../../renderers/cubeArt';
import { colors as c, craft, floorPavers, pottery, type PropGroup } from '../../renderers/storybookKit';
import { lantern, shadeCanopy } from '../../renderers/spineKit';
import { groundHeight } from '../../sim/terrain';
import type { Position, Zone } from '../../sim/types';
import type { DistrictDesign, DistrictId, DistrictRun } from '../model';
import { districtStation, stationPosition } from '../simulation';

const routeBlue = 0x417c9b, routeGold = 0xc58b46, saltPink = 0xd1a7a2;
const empty: readonly PropGroup[] = [];

function at(id: string, x: number, z: number, pieces: (y: number) => CubeArt[], y = groundHeight(x, z)): PropGroup {
  return { id: `market-district-${id}`, x, y, z, boxes: pieces(y) };
}

function atStation(design: DistrictDesign, id: string) {
  return stationPosition(districtStation(design, id));
}

function routeTile(x: number, y: number, z: number, tone: number, yaw = 0) {
  return [
    craft(x, y + .015, z, .78, .033, .68, c.pale, 'stone', 'dressed', yaw),
    craft(x, y + .049, z, .21, .023, .52, tone, 'tile', 'dressed', yaw),
  ];
}

function loomRail(x: number, y: number, z: number, tone: number) {
  return [
    craft(x - .61, y, z, .12, 1.94, .12, c.oldTimber, 'timber'),
    craft(x + .61, y, z, .12, 1.94, .12, c.oldTimber, 'timber'),
    craft(x, y + 1.84, z, 1.57, .12, .14, c.wood, 'timber', 'dressed'),
    craft(x, y + 1.32, z + .035, 1.12, .55, .06, tone, 'cloth'),
    craft(x, y + 1.43, z + .072, .97, .075, .024, c.linen, 'cloth'),
  ];
}

function curb(x: number, y: number, z: number, width: number) {
  return [
    craft(x, y - .05, z, width, .54, .50, c.sandstone, 'brick', 'dressed'),
    craft(x, y + .48, z, width + .085, .10, .58, c.pale, 'stone', 'dressed'),
  ];
}

const court = [
  at('court-forebay-apron', -34.8, 18.1, () => floorPavers(-34.8, 18.1, 6, 2, 1.18, 1.25)),
  at('court-arcade-lane', -26.3, 13.35, () => floorPavers(-26.3, 13.35, 2, 5, .89, .97)),
  at('court-street-well-border', -36.1, 15.2, (y) => [
    ...curb(-36.1, y, 15.2, 1.58), ...pottery(-35.16, y, 15.2, .64, c.warmGlaze),
  ]),
  at('court-arcade-shade', -24.55, 11.87, (y) => [
    ...shadeCanopy(-24.55, y, 11.87, 2.5, 1.82, routeGold, 2.56),
    ...pottery(-23.78, y, 11.60, .72, c.terra),
    ...lantern(-23.41, y, 12.90, .87),
  ]),
  at('court-forebay-cloth', -32.47, 16.27, (y) => loomRail(-32.47, y, 16.27, routeGold)),
  at('court-west-roof-dyer', -41.36, 5.45, (y) => [
    ...loomRail(-41.36, y, 5.45, c.terra), ...pottery(-42.2, y, 5.42, .55, c.glaze),
  ], 5.4),
  at('court-crossing-marks', -32.3, 3, (y) => [-36, -32, -28].flatMap((x) => routeTile(x, y, 3, routeBlue, Math.PI / 2)), 5.4),
  at('court-covered-route-marks', -26.7, 14.44, () => [15.9, 14.2, 12.9].flatMap((z) => routeTile(-26.7, groundHeight(-26.7, z), z, routeGold))),
];

const flats = [
  at('glass-white-causeway', 65.7, 127.4, () => floorPavers(65.7, 127.4, 8, 1, 1.04, 1.15)),
  at('glass-pack-approach', 82.6, 131.7, () => floorPavers(82.6, 131.7, 6, 2, 1.08, 1.15)),
  at('glass-west-bund', 59.2, 125.36, (y) => [
    ...curb(59.2, y - .19, 125.36, 2.45), ...pottery(57.7, y, 125.24, .70, saltPink),
  ]),
  at('glass-sluice-stones', 69.9, 118.13, (y) => [
    craft(69.9, y - .07, 118.13, 1.78, .23, 1.72, c.grout, 'stone', 'dressed'),
    craft(69.9, y + .16, 118.13, .62, .055, 1.53, c.water, 'water'),
    ...[-.6, .6].map((dx) => craft(69.9 + dx, y + .11, 118.13, .22, .37, 1.39, c.pale, 'salt', 'dressed')),
    ...lantern(71.2, y, 118.8, .9),
  ]),
  at('glass-terrace-pack-shade', 74.65, 124.36, (y) => shadeCanopy(74.65, y, 124.36, 2.28, 2.02, c.blueCloth, 2.34), 4.8),
  at('glass-next-wagon-banner', 81.17, 136.22, (y) => [
    ...lantern(81.17, y, 136.22, .9), ...loomRail(82.2, y, 135.4, c.glaze),
  ]),
];

const east = [
  at('east-apron', 74.6, 28.1, () => floorPavers(74.6, 28.1, 7, 4, 1.19, 1.24)),
  at('east-axle-approach', 76, 28.4, () => [74.77, 77.23].flatMap((x) =>
    [26.9, 27.95, 29, 30.05].flatMap((z) => routeTile(x, groundHeight(x, z), z, routeGold)))),
  at('east-check-rail', 81.22, 29.8, (y) => [...loomRail(81.22, y, 29.8, c.terra), ...pottery(82.05, y, 29.7, .67, c.ochre)]),
  at('east-covered-freight', 81.1, 35.78, (y) => [
    ...shadeCanopy(81.1, y, 35.78, 5.01, 3.22, c.glaze, 2.78), ...lantern(83.75, y, 37.4, .92),
  ]),
  at('east-express-stand', 69.75, 33.7, (y) => [
    craft(69.75, y, 33.7, .74, .41, .7, c.grout, 'stone', 'dressed'), ...loomRail(69.75, y + .4, 33.7, routeGold),
  ]),
  at('east-hoist-foot-lane', 78.12, 8.35, () => [4.5, 8.35, 11.55].flatMap((z) => routeTile(78.12, groundHeight(78.12, z), z, c.glaze))),
];

export function marketDistrictLandmarks(id: DistrictId, zone: Zone): readonly PropGroup[] {
  if (zone !== 'basin') return empty;
  if (id === 'court') return court;
  if (id === 'flats') return flats;
  return id === 'east' ? east : empty;
}

function taggedCrate({ x, y, z }: Position, tone: number): CubeArt[] {
  return [
    craft(x, y, z, .73, .58, .69, c.wood, 'timber', 'dressed'),
    craft(x, y + .49, z, .78, .10, .73, c.oldTimber, 'timber', 'dressed'),
    craft(x, y + .54, z, .15, .062, .73, tone, 'cloth'),
    craft(x, y + .27, z + .35, .29, .15, .034, tone, 'cloth'),
  ];
}

function loadAt(id: string, at: Position, count: number, tone: number) {
  const boxes = Array.from({ length: count }, (_, index) => taggedCrate({
    x: at.x + (index - (count - 1) / 2) * .82, y: at.y, z: at.z - .68,
  }, tone)).flat();
  return { id, ...at, boxes };
}

function courtOutput(design: DistrictDesign, run: DistrictRun): readonly PropGroup[] {
  if (!run.completed || !run.facts.awning) return empty;
  const rooftop = run.facts.path === 'roof';
  const { x, y, z } = atStation(design, rooftop ? 'court-roof-receiving' : 'court-arcade');
  const color = rooftop ? routeBlue : routeGold;
  const high = run.facts.awning === 'storm-cover' ? 2.18 : 2.56;
  return [{ id: 'market-district-finished-shade', x, y, z, boxes: [
    ...shadeCanopy(x, y, z - 1.28, 3.25, rooftop ? 2.1 : 2.65, color, high),
    craft(x - 1.44, y + .78, z - .99, .32, .60, .07, c.linen, 'cloth'),
  ] }];
}

function saltOutput(design: DistrictDesign, run: DistrictRun): readonly PropGroup[] {
  const { drained, sealed, grade, crates, turn, crateTransferred } = run.facts;
  const result: PropGroup[] = [];
  if (drained === 1 || turn === 'drained') {
    const at = atStation(design, 'glass-clear-bed');
    result.push({ id: 'market-district-crystal-crust', ...at, boxes: [
      craft(at.x, at.y + .245, at.z - 1.35, 2.35, .044, 1.04, 0xece6cf, 'salt', 'dressed'),
      craft(at.x - .15, at.y + .278, at.z - 1.33, 1.46, .044, .53, 0xdad6e7, 'salt', 'outcrop'),
    ] });
  } else if (turn === 'filled') {
    const at = atStation(design, 'glass-coarse-bed');
    result.push({ id: 'market-district-coarse-brine', ...at, boxes: [
      craft(at.x, at.y + .241, at.z - 1.35, 2.35, .035, 1.04, c.waterShadow, 'water', 'dressed'),
    ] });
  }
  if (sealed === 1 || run.completed) {
    const at = atStation(design, run.completed ? 'glass-dock' : 'glass-pack');
    const count = (crates === 2 ? 2 : 1) - (run.completed && crateTransferred === 1 ? 1 : 0);
    if (count) result.push(loadAt('market-district-finished-salt', at, count, grade === 'fine' ? 0xd0dfe0 : saltPink));
  }
  return result;
}

function eastOutput(design: DistrictDesign, run: DistrictRun): readonly PropGroup[] {
  const { lane, weighed, crates, held, weight } = run.facts;
  if (!run.completed && !weight && !lane) return empty;
  if (lane) {
    const covered = lane === 'covered';
    const at = atStation(design, covered ? 'east-hold' : 'east-fast');
    const tone = covered ? c.glaze : routeGold;
    const result = [loadAt('market-district-booked-load', at, crates === 2 ? 2 : 1, tone)];
    if (held === 1) result.push(loadAt('market-district-held-crate', atStation(design, 'east-hold'), 1, c.terra));
    if (run.completed) result.push({ id: 'market-district-booking-pennant', ...at, boxes: loomRail(at.x - .7, at.y, at.z - 1.38, tone) });
    return result;
  }
  const scale = atStation(design, 'east-scale');
  const at = atStation(design, run.completed ? 'east-hoist' : 'east-scale');
  const tone = run.completed ? c.glaze : weighed ? c.ochre : run.attempts > 0 ? 0xb85e45 : c.linen;
  return [
    loadAt('market-district-weighed-goods', { ...scale, x: scale.x + 2.3, z: scale.z + 1.76 }, crates === 2 ? 2 : 1, c.glaze),
    { id: 'market-district-scale-pennant', ...at, boxes: loomRail(at.x - 1.48, at.y, at.z - 1.18, tone) },
  ];
}

export function marketDistrictOutput(design: DistrictDesign, run: DistrictRun, zone: Zone): readonly PropGroup[] {
  if (zone !== 'basin') return empty;
  if (design.id === 'court') return courtOutput(design, run);
  if (design.id === 'flats') return saltOutput(design, run);
  return design.id === 'east' ? eastOutput(design, run) : empty;
}
