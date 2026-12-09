import { colors as c, craft, type PropGroup } from '../renderers/storybookKit';
import { OUTER_ROAD, groundHeight } from '../sim/terrain';

// Branches from the perimeter road to the working entrance in each district.
const entries = [
  { id: 'court', x: -11, z: 30.9, tone: 0x427d76, yaw: -.3 },
  { id: 'east-approach', x: 56, z: 30.8, tone: 0xba8c47, yaw: .39 },
  { id: 'east-yard', x: 69.5, z: 33.2, tone: 0xba8c47, yaw: .31 },
  { id: 'salt-gate', x: 108.5, z: 133.3, tone: 0x5e9e9a, yaw: -.68 },
  { id: 'salt-loading', x: 86.3, z: 139.6, tone: 0x5e9e9a, yaw: -.38 },
  { id: 'oasis', x: -108.5, z: 124.7, tone: 0x70864e, yaw: -.47 },
  { id: 'oasis-foot', x: -114, z: 92.7, tone: 0x70864e, yaw: -.43 },
  { id: 'canyon', x: -.43, z: -.13, tone: 0x29838b, yaw: 2.79 },
  { id: 'northwatch', x: -38.4, z: -30.3, tone: 0xa96b54, yaw: -.55 },
  { id: 'ridge', x: 52.8, z: -49.5, tone: 0xbd9d59, yaw: .39 },
];

const turnstones = OUTER_ROAD.slice(0, -1).map(({ x, z }, index) => ({
  id: `perimeter-${index}`, x: x + (x > 95 ? 5 : 0), z: z + (x > 95 ? 0 : z > 100 ? 5 : -5), tone: c.glaze, yaw: 0,
}));

export const districtConnections: readonly PropGroup[] = [...entries, ...turnstones].map(({ id, x, z, tone, yaw }) => {
  const y = groundHeight(x, z), road = id.startsWith('perimeter');
  const high = road ? .79 : 1.83;
  return { id: `district-connection-${id}`, x, y, z, boxes: [
    craft(x, y -.08, z, .47, high, .47, c.sandstone, 'brick', 'dressed'),
    craft(x, y + high - .12, z, .69, .19, .63, tone, 'tile', 'dressed'),
    ...(road ? [] : [
      craft(x + Math.cos(yaw) * .32, y + high - .45, z - Math.sin(yaw) * .32, 1.13, .32, .14, tone, 'tile', 'dressed', yaw),
      craft(x + Math.cos(yaw) * .33, y + high - .32, z - Math.sin(yaw) * .33 + .07, .76, .07, .12, c.pale, 'tile', undefined, yaw),
    ]),
  ] };
});
