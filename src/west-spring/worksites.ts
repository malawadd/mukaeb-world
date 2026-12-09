import { colors, craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument, Point } from '../free-roam/sim/types';
import { buildGrowersRooms } from './stonework/growers';
import { springHeightAt } from './terrain';

export const stations = {
  keeper: { x: 4.7, z: 21.3, label: 'Talk to Amira' },
  gardenGate: { x: -17.3, z: 7.8, label: 'Kitchen sluice' },
  gardenHarvest: { x: -16.85, z: 15.85, label: 'Kitchen beds' },
  orchardGate: { x: 26.7, z: -16.05, label: 'Orchard headgate' },
  orchardHarvest: { x: 26.3, z: -23.4, label: 'Pick ripe fruit' },
  packing: { x: 18.4, z: 14.5, label: 'Pack the harvest' },
} as const;

const ash = 0xe3b788, clay = 0xb97956, jade = 0x287f74, dark = 0x6e4a38;

const growers = buildGrowersRooms(springHeightAt);
export const springWorkSolids: readonly Monument[] = growers.solids;

function table(id: string, { x, z }: Point, color: number): PropGroup {
  const y = springHeightAt(x, z);
  return { id, x, y, z, boxes: [
    ...[-.73, .73].map((dx) => craft(x + dx, y -.018, z, .24, 1.11, .69, dark, 'timber')),
    craft(x, y + 1.05, z, 1.91, .155, .91, color, 'timber', 'dressed'),
    craft(x - .22, y + 1.203, z + .10, .90, .043, .61, 0xe9ca99, 'cloth'),
    craft(x + .69, y + 1.205, z - .13, .32, .28, .35, jade, 'tile', 'outcrop'),
  ] };
}

function sluice(id: string, { x, z }: Point, high: boolean): PropGroup {
  const y = springHeightAt(x, z);
  const rillZ = z - 1.05;
  const boxes = [craft(x, y, rillZ, 1.5, .36, 1.24, clay, 'brick', 'dressed'),
    craft(x, y + .36, rillZ, 1.28, .09, 1.12, jade, 'stone', 'dressed'),
    craft(x, y + .40, rillZ, .46, .54, .39, dark, 'timber'),
    craft(x, y + .82, rillZ, .98, .12, .18, high ? 0xd89644 : 0x83a55d, 'tile'),
    craft(x, y + .45, rillZ, .66, .18, .86, colors.waterShadow, 'tile')];
  return { id, x, y, z: rillZ, boxes };
}

export const springWorkyard: readonly PropGroup[] = [...growers.art,
  table('share-ledger', { x: stations.keeper.x + .85, z: stations.keeper.z - .77 }, clay),
  table('packing-table', { x: stations.packing.x, z: stations.packing.z - .9 }, ash),
  sluice('kitchen-weir', stations.gardenGate, false), sluice('orchard-weir', stations.orchardGate, true),
];
