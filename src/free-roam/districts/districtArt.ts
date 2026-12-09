import { box, type CubeArt } from '../renderers/cubeArt';
import { colors as c, craft, pottery, type PropGroup } from '../renderers/storybookKit';
import { packedGoods, shadeCanopy } from '../renderers/spineKit';
import { groundHeight } from '../sim/terrain';
import type { Zone } from '../sim/types';
import { districtConnections } from './connections';
import { districtDesign, districtDesigns } from './designs';
import { marketDistrictLandmarks } from './design/marketDistrictArt';
import { waterDistrictLandmarks } from './design/waterDistrictArt';
import type { DistrictDesign, DistrictMode, DistrictStation } from './model';
import { stationPosition } from './simulation';

const districtColor: Record<DistrictDesign['id'], number> = {
  court: 0x476460, canyon: 0x257f82, east: 0xb37a39, flats: 0x448c89, spring: 0x67854c,
  ridge: 0xb89959, northwatch: 0xaf6855,
};

function worksite(station: DistrictStation, color: number): CubeArt[] {
  const { x, y, z } = stationPosition(station);
  const toward = z - 1.35;
  if (station.id === 'court-swatch') return [
    craft(x, y, toward, 2.29, .73, .60, c.oldTimber, 'timber', 'dressed'),
    craft(x, y + .68, toward, 2.39, .13, .71, c.wood, 'timber'),
    ...[-.80, -.26, .29, .83].map((offset, index) => craft(x + offset, y + .84, toward + .08, .42, .13, .53,
      [c.glaze, c.linen, c.terra, c.blueCloth][index], 'cloth')),
    craft(x - 1.01, y, toward - .28, .13, 2.38, .14, c.wood, 'timber'),
    craft(x - .64, y + 1.86, toward - .27, .89, .42, .10, c.terra, 'cloth'),
  ];
  switch (station.visual) {
    case 'desk':
      return [craft(x, y, toward, 1.42, .69, .56, c.oldTimber, 'timber', 'dressed'),
        craft(x, y + .69, toward, 1.56, .13, .68, color, 'tile', 'dressed'),
        craft(x, y + .82, toward + .045, .6, .045, .38, c.pale, 'cloth')];
    case 'rack':
      return [...packedGoods(x, y, toward, color), craft(x, y + .51, toward - .52, 1.65, .12, .38, c.wood, 'timber')];
    case 'scale':
      return [craft(x, y + .022, z, 2.6, .09, 3.45, c.darkStone, 'tile'),
        craft(x - 1.24, y + .11, z, .14, .033, 3.45, c.ochre, 'tile'),
        craft(x + 1.24, y + .11, z, .14, .033, 3.45, c.ochre, 'tile'),
        craft(x + 1.84, y, z - .72, .20, 1.34, .20, c.oldTimber, 'timber'),
        craft(x + 1.84, y + 1.25, z - .72, .56, .31, .34, color, 'tile')];
    case 'gauge':
      return [craft(x, y, toward, 1.64, .84, .60, c.sandstone, 'brick', 'dressed'),
        craft(x, y + .83, toward, .57, .42, .40, color, 'tile', 'dressed'),
        craft(x + .47, y + .90, toward, .14, .26, .13, c.ochre, 'tile')];
    case 'bed':
      return [craft(x, y - .08, toward, 2.68, .24, 1.32, c.grout, 'stone', 'dressed'),
        craft(x, y + .17, toward, 2.48, .06, 1.14, color, 'water'), ...pottery(x + 1.55, y, toward, .55, c.linen)];
    case 'vane':
    case 'beacon':
      return [craft(x, y, toward, .88, .26, .88, c.grout, 'stone', 'dressed'),
        craft(x, y + .24, toward, .28, 1.51, .28, c.oldTimber, 'timber'),
        craft(x, y + 1.74, toward, .62, .36, .47, color, 'tile', 'dressed'),
        craft(x, y + 2.07, toward, .77, .11, .58, c.pale, 'stone', 'dressed')];
  }
}

function approach(design: DistrictDesign, color: number): PropGroup[] {
  const parts: PropGroup[] = [];
  const path = design.id === 'court' ? [design.route[0], { x: -34.3, z: 17.4 }, { x: -36.44, z: 16.0 },
    { x: -36.6, z: 12.1 }, ...design.route.slice(2)] : design.route;
  for (let index = 1; index < path.length; index++) {
    const a = path[index - 1], b = path[index];
    const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
    if (span < .5 || design.id === 'ridge' && index >= 3) continue;
    const paved = design.id === 'court' && index < 5;
    const size = Math.ceil(span / (paved ? 1.45 : 8)), yaw = Math.atan2(dx, dz);
    for (let i = 0; i < size; i++) {
      const x = a.x + dx * (i + .22) / size, z = a.z + dz * (i + .22) / size;
      const y = groundHeight(x, z);
      parts.push({ id: `district-${design.id}-route-mark-${index}-${i}`, x, y, z, boxes: [
        craft(x, y + .016, z, paved ? 1.94 : .62, .075, paved ? span / size - .04 : 1.09,
          paved && i % 3 === 2 ? c.sandstone : c.pale, 'stone', 'dressed', yaw),
        ...(!paved || i % 4 === 0 ? [craft(x, y + .092, z, .28, .025, .72, color, 'tile', undefined, yaw)] : []),
      ] });
    }
  }
  return parts;
}

function arrival(design: DistrictDesign, color: number): PropGroup {
  const { start } = design;
  const y = start.y ?? groundHeight(start.x, start.z);
  const yaw = start.yaw ?? Math.PI;
  const dx = Math.cos(yaw) * 2.5, dz = -Math.sin(yaw) * 2.5;
  const x = start.x - dx, z = start.z - dz;
  const boxes = y > 9 ? [
    craft(x, y, z, 1.22, .29, 1.1, c.grout, 'stone', 'dressed'),
    craft(x, y + .29, z, .17, 2.39, .17, c.wood, 'timber'),
    craft(x + .36, y + 2.15, z, .82, .44, .12, color, 'cloth'),
  ] : design.id === 'court' ? [
    craft(x, y, z, .57, 2.59, .59, c.sandstone, 'brick', 'dressed'),
    craft(x, y + 2.57, z, .78, .19, .78, color, 'tile', 'dressed'),
    craft(x + .48, y + 1.85, z + .22, 1.11, .5, .14, color, 'cloth'),
    craft(x + .48, y + 2.04, z + .32, .68, .085, .075, c.pale, 'tile'),
  ] : shadeCanopy(x - dx * .31, y, z - dz * .31, 3.05, 2.2, color, 2.65);
  return { id: `district-${design.id}-arrival`, x, y, z, boxes };
}

function hoistApproach(): PropGroup[] {
  const posts = [73.36, 77.62].map((x, index) => {
    const z = .45, y = groundHeight(x, z);
    return { id: `district-hoist-ramp-post-${index}`, x, y, z, boxes: [
      craft(x, y, z, .60, .37, .59, c.grout, 'stone', 'dressed'),
      craft(x, y + .28, z, .19, 2.34, .19, c.oldTimber, 'timber'),
      craft(x + (index ? -.30 : .30), y + 1.97, z, .67, .53, .084, 0xe3a858, 'cloth'),
    ] };
  });
  return [...posts, ...[4.1, 8.2, 12.4].map((z) => {
    const x = 78.1, y = groundHeight(x, z);
    return { id: `district-hoist-feeder-${z}`, x, y, z, boxes: [
      craft(x, y + .035, z, .58, .052, 1.94, c.pale, 'stone', 'dressed'),
      craft(x, y + .085, z, .22, .023, 1.25, c.ochre, 'tile'),
    ] };
  })];
}

function forebayEdge(): PropGroup[] {
  return [14.9, 16.4, 17.9].map((z, index) => {
    const x = -38.12, y = groundHeight(x, z);
    return { id: `district-forebay-curb-${index}`, x, y, z, boxes: [
      craft(x, y - .035, z, .32, .27, 1.46, c.sandstone, 'brick', 'dressed'),
      craft(x, y + .233, z, .42, .11, 1.46, c.pale, 'stone', 'dressed'),
      ...(index === 2 ? [craft(x, y + .22, z + .55, .48, .22, .46, c.glaze, 'tile', 'dressed')] : []),
    ] };
  });
}

function lowChannelApproach(): PropGroup[] {
  return [[27, -32.8], [26.5, -33.8], [26.05, -34.8]].map(([x, z], index) => {
    const y = groundHeight(x, z);
    return { id: `district-canyon-low-route-${index}`, x, y, z, boxes: [
      craft(x, y + .015, z, 1.4, .052, .95, c.pale, 'stone', 'dressed', .44),
      craft(x + .52, y + .068, z, .24, .041, .62, c.glaze, 'tile', undefined, .44),
    ] };
  });
}

const joinedArt = new Map<string, readonly PropGroup[]>();
export function placeDistrictArt(zone: Zone, mode: DistrictMode | undefined): readonly PropGroup[] {
  if (!mode) return [];
  const key = `${zone}/${mode}`, cached = joinedArt.get(key);
  if (cached) return cached;
  const districts = mode === 'joined' ? districtDesigns : [districtDesign(mode)];
  const result = districts.flatMap((design) => {
    const tone = districtColor[design.id];
    return [
      ...design.stations.filter((station) => (station.zone ?? 'basin') === zone)
        .map((station) => ({ id: `district-${design.id}-${station.id}`, ...stationPosition(station), boxes: worksite(station, tone) })),
      ...waterDistrictLandmarks(design.id, zone),
      ...marketDistrictLandmarks(design.id, zone),
      ...(zone === 'basin' ? [arrival(design, tone), ...approach(design, tone)] : []),
      ...(zone === 'basin' && design.id === 'east' ? hoistApproach() : []),
      ...(zone === 'basin' && design.id === 'court' ? forebayEdge() : []),
      ...(zone === 'basin' && design.id === 'canyon' ? lowChannelApproach() : []),
    ];
  });
  if (mode === 'joined' && zone === 'basin') result.push(...districtConnections);
  joinedArt.set(key, result);
  return result;
}

export function workPin(x: number, y: number, z: number, time: number): CubeArt[] {
  const base = y + 2.9 + Math.sin(time * 3.1) * .11;
  return [box(x, base, z, .43, .42, .15, 0xf5c36d, Math.PI / 4),
    box(x, base + .105, z + .084, .23, .19, .045, 0xfff3d3, Math.PI / 4)];
}
