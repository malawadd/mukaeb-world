import { spineAtlas, type SpineDistrict } from '../sim/spineAtlas';
import { ROADS, SHUTTLE_ROUTE } from '../sim/layout';
import { SPINE_GRADED_PATHS } from '../sim/spineTerrain';
import { groundHeight, OUTER_ROAD, RIDGE_TRAIL } from '../sim/terrain';
import type { Point } from '../sim/types';
import { hash, type CubeArt } from './cubeArt';
import { lantern, packedGoods, pool, shadeCanopy, windTower } from './spineKit';
import { colors as c, craft, masonryBands, type PropGroup } from './storybookKit';

function at(id: string, x: number, z: number, parts: (y: number) => CubeArt[], y = groundHeight(x, z)): PropGroup {
  return { id, x, y, z, boxes: parts(y) };
}

function gate(x: number, y: number, z: number, width: number, height: number, color = c.terra): CubeArt[] {
  const parts = [-1, 1].flatMap((side) => masonryBands(x + side * width / 2, y, z, 1.7, 2.01, height));
  parts.push(craft(x, y + height * .8, z, width + 1.15, height * .24, 1.37, color, 'stone', 'dressed'));
  parts.push(craft(x, y + height * .96, z, width * .76, .26, 1.4, c.pale, 'stone', 'outcrop'));
  return parts;
}

function court(): PropGroup[] {
  return [
    at('spine-stall-indigo', -19, 17, (y) => [...shadeCanopy(-19, y, 17, 5.2, 3.5, c.blueCloth), ...packedGoods(-20.2, y, 17, c.blueCloth)]),
    at('spine-stall-orange', -26, 7.7, (y) => [...shadeCanopy(-28.7, y, 8, 4.3, 2.8, c.terra), ...packedGoods(-29, y, 8, c.ochre)]),
    at('spine-yard-shade', -40, 17, (y) => [...shadeCanopy(-40, y, 17, 4.4, 3.15), ...packedGoods(-40.7, y, 17.4)]),
    at('spine-stable-awning', 14.4, 8, (y) => [...shadeCanopy(14.4, y, 8, 4.1, 2.9, c.ochre), ...packedGoods(14.9, y, 8.4)]),
    at('spine-court-freight-bay', -7, 36, (y) => [...shadeCanopy(-7, y, 36, 5.8, 2.8, c.glaze), ...packedGoods(-8.6, y, 37, c.salt)]),
    at('spine-court-link', 7, -5, (y) => [...shadeCanopy(7, y, -5, 5.5, 3.15, c.terra), ...lantern(9.9, y, -4, 1.2)]),
    at('spine-court-cloth-street', -5.2, -7.5, (y) => [...shadeCanopy(-5.2, y, -7.5, 4.0, 2.75, c.ochre), ...packedGoods(-6.65, y, -7.6)]),
    at('spine-court-sun-room-caps', 14, .1, (y) => [craft(14, y + 6.68, .1, 5.4, .22, 4.52, c.glaze, 'tile', 'dressed'),
      ...windTower(13.1, y + 6.84, -.55, 3.2, c.pale)]),
    at('spine-roof-loom', -26, 5.5, (y) => [...shadeCanopy(-26, y, 5.5, 2.6, 1.85, c.blueCloth, 2.35), ...packedGoods(-26.3, y, 5.6)], 5.4),
    at('spine-roof-pennant-mast', -42.2, 5.8, (y) => [...lantern(-42.2, y, 5.8, 1.55), ...packedGoods(-41.6, y, 6, c.terra)], 5.4),
  ];
}

function canyon(): PropGroup[] {
  const result = [
    at('spine-canyon-throat', 22, -22, (y) => gate(22, y, -22, 8.5, 6.7)),
    at('spine-cistern-service-shed', 44, -39, (y) => [...shadeCanopy(44, y, -39, 5.1, 3.2), ...packedGoods(43.9, y, -38.7)]),
    at('spine-canyon-lower-gauge', 25.8, -35.7, (y) => [...lantern(26.5, y, -34.5, .8), ...pool(24, y, -36, 2.6, 2.4)]),
    at('spine-bridge-upper-keeper', 36.6, -36.9, (y) => [...shadeCanopy(36.6, y, -36.9, 1.95, 1.65, c.linen, 2.6), ...packedGoods(36.2, y, -37.4)], 10.8),
    at('spine-cistern-service-winch', 37.9, -40.15, (y) => [craft(38.45, y, -40.15, .43, 12.4 - y, .51, c.oldTimber, 'timber'),
      craft(37.94, 12.35, -40.15, 1.24, .25, .30, c.oldTimber, 'timber'), craft(37.9, y + .2, -40.15, .045, 12.1 - y, .045, c.lintel, 'timber')]),
  ];
  for (const [index, x] of [13.2, 18.7, 25.2, 31.7].entries()) {
    result.push(at(`spine-canal-${index}`, x, -37.55, (y) => [craft(x, y - .16, -37.55, 6.4, .22, .62, c.deepGlaze, 'tile'),
      craft(x, y + .055, -37.55, 6.39, .055, .38, c.ochre, 'stone')], 10.61));
  }
  return result;
}

function ridge(): PropGroup[] {
  return [
    at('spine-lookout-station', 112.3, -132.2, (y) => [...shadeCanopy(112.3, y, -132.2, 2.4, 1.5, c.ochre), ...packedGoods(112.1, y, -132.25)], 43),
    at('spine-wind-mid-mast', 96.25, -147.95, (y) => windTower(96.25, y, -147.95, 4.4, c.sandstone), 50),
    at('spine-wind-upper-mast', 143.8, -150.1, (y) => windTower(143.8, y, -150.1, 6.5, c.terra), 58),
    at('spine-ridge-arch', 77, -98, (y) => gate(77, y, -98, 7.8, 6.2, c.pale)),
  ];
}

function northwatch(): PropGroup[] {
  return [
    at('spine-watch-ear', -132, -100, (y) => windTower(-132, y, -100, 7.2, c.terra), 35.8),
    at('spine-watch-shelter', -126, -96.7, (y) => [...shadeCanopy(-126, y, -96.7, 2.2, 1.6, c.ochre), ...packedGoods(-125.6, y, -96.7)], 35.8),
    at('spine-watch-arch', -96, -61, (y) => gate(-96, y, -61, 6.45, 5.9, c.terra)),
  ];
}

function east(): PropGroup[] {
  return [
    at('spine-hoist-framing', 79.9, 18.9, (y) => [craft(79.9, y, 17.35, .35, 6.4, .36, c.oldTimber, 'timber'),
      craft(79.9, y, 20.5, .35, 6.4, .36, c.oldTimber, 'timber'), craft(79.9, y + 6.3, 18.94, .5, .41, 4.85, c.wood, 'timber'),
      craft(79.9, y + 3.06, 18.4, .11, 3.3, .11, c.lintel, 'timber'), ...lantern(79.6, y + 3.3, 19.7, .92)]),
    at('spine-east-transfer-shelter', 74.2, 15.65, (y) => shadeCanopy(74.2, y, 15.65, 2.6, 1.6, c.terra), 7.2),
    at('spine-east-box-row', 84.1, 24, (y) => [...packedGoods(82.5, y, 24), ...packedGoods(84.95, y, 24.1, c.terra)]),
  ];
}

function flats(): PropGroup[] {
  const result: PropGroup[] = [at('spine-glasswind-salt-racks', 76.2, 123.6, (y) => shadeCanopy(76.2, y, 123.6, 2.8, 1.6, c.blueCloth), 4.8)];
  const bedTones = [0x57a9aa, 0xce9c9b, 0x9cb9b1, 0xebd0ad, 0x73a9a0, 0xa59cae, 0x9dcbbb, 0xd7b796, 0xd7c4ce];
  for (let index = 0; index < bedTones.length; index++) {
    const row = Math.floor(index / 3), x = 55 + index % 3 * 8.4 - (row === 2 ? 7.1 : 0), z = 110 + row * 6.75;
    result.push(at(`spine-salt-pan-${index}`, x, z, (y) => [
      ...pool(x, y, z, 7.25, 5.73, true).map((piece) => piece.finish === 'water' ? { ...piece, color: bedTones[index] } : piece),
      craft(x - 3.55, y + .095, z, .20, .20, 5.75, c.salt, 'salt'),
      craft(x + 3.55, y + .095, z, .20, .20, 5.75, c.salt, 'salt'),
      craft(x - .54, y + .14, z + .36, 3.58, .021, .08, 0xcbded4, 'water'),
    ]));
  }
  result.push(at('spine-salt-road-marker', 93, 144, (y) => [...shadeCanopy(93, y, 144, 6, 3.4, c.blueCloth), ...packedGoods(91.8, y, 144, c.salt)]));
  return result;
}

function spring(): PropGroup[] {
  return [at('spine-spring-upper-shade', -130, 89.25, (y) => shadeCanopy(-130, y, 89.25, 2.9, 1.8), 27.2)];
}

function waymarks(id: string, points: readonly Point[], spacing: number, offset: number): PropGroup[] {
  let remaining = spacing * .6;
  const result: PropGroup[] = [];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    for (; remaining < length; remaining += spacing) {
      const x = a.x + (dx * remaining - dz * offset) / length;
      const z = a.z + (dz * remaining + dx * offset) / length;
      result.push(at(`${id}-${result.length}`, x, z, (y) => [...lantern(x, y, z, 1.6),
        craft(x + .31, y + 2.75, z, .74, .34, .06, c.glaze, 'cloth')]));
    }
    remaining -= length;
  }
  return result;
}

const dressers: Record<SpineDistrict, () => PropGroup[]> = { court, canyon, ridge, northwatch, east, flats, spring };

export const spineDistrictArt: readonly PropGroup[] = [
  ...spineAtlas.flatMap(({ id, cues }) => [...dressers[id](), ...cues.map(([key, , x, z, kind]) =>
    at(`spine-cue-${key}`, x, z, (y) => {
      if (kind === 'awning' || kind === 'shelter') return [...shadeCanopy(x, y, z, 5.05, 2.95, c.ochre), ...lantern(x + 2.6, y, z)];
      if (kind === 'vane') return windTower(x, y, z, 5.4);
      if (kind === 'pan') return [...pool(x, y, z, 5.2, 3.1, true), ...lantern(x + 2, y, z + 2, 1.6)];
      return [...lantern(x, y, z, 2), ...lantern(x + 3.2, y, z + .35, 1.55)];
    }))]),
  ...waymarks('spine-outer-mile', OUTER_ROAD, 34, 7),
  ...waymarks('spine-ridge-mile', RIDGE_TRAIL, 31, 3.7),
  ...waymarks('spine-shuttle-lantern', SHUTTLE_ROUTE, 29, 4.7),
  ...waymarks('spine-northwatch-turn', ROADS.find(({ id }) => id === 'northwatch-trail')!.points, 33, 3.6),
  ...SPINE_GRADED_PATHS.flatMap(({ id, points }) => waymarks(id, points, 24, 2.8)),
];
