import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Monument, Point } from '../../free-roam/sim/types';
import { springHeightAt } from '../terrain';
import { irrigationGuide, type Irrigation, type IrrigationBed } from './irrigation';
import { irrigationChannels, irrigationPlots, irrigationStations } from './irrigationLayout';

const plaster = 0xe4b785, sandstone = 0xbe855b, bricks = 0x9c6646;
const timber = 0x694e37, conduit = 0x5e6752, glaze = 0x357e76;
const water = 0x4eafab, foam = 0xb3e4cf, danger = 0xf3a85a;
const pigments = { inlet: glaze, seed: 0x718f47, market: 0xd08245, return: 0x62777e };
const solids: Monument[] = [];

function obstruction(id: string, body: CubeArt): void {
  solids.push({ id: `irrigation-${id}`, ...body, kind: 'wall' });
}

type Reach = keyof typeof irrigationStations;
function boardAnchor(id: Reach) {
  const at = irrigationStations[id];
  const x = at.x + (id === 'market' ? -.95 : .95);
  const z = at.z + (id === 'return' ? 1.37 : -.87);
  return { x, z, y: springHeightAt(x, z) };
}

function structure(id: Reach): PropGroup {
  const { x, y, z } = boardAnchor(id), hue = pigments[id];
  const block = craft(x, y, z, .79, .66, .70, sandstone, 'brick', 'dressed');
  obstruction(id + '-base', block);
  const boxes = [block,
    craft(x, y + .50, z, .93, .13, .79, plaster, 'stone', 'dressed'),
    craft(x, y + .63, z, .48, .89, .42, timber, 'timber'),
    craft(x, y + 1.30, z, .57, .20, .54, hue, 'tile', 'dressed'),
    craft(x, y + .86, z + .24, .48, .37, .045, hue, 'tile'),
  ];
  if (id === 'inlet') {
    boxes.push(craft(x + 1.02, y, z, 1.24, .29, 1.09, bricks, 'brick', 'dressed'),
      craft(x + 1.02, y + .26, z, 1.32, .14, 1.26, plaster, 'stone', 'dressed'),
      craft(x + 1.02, y + .40, z, .73, .08, .81, glaze, 'tile'));
  }
  if (id === 'return') {
    for (let index = -2; index <= 2; index++) boxes.push(craft(x + index * .19, y + .13, z - .6,
      .065, .09, .63, conduit, 'tile'));
  }
  return { id: `spring-irrigation-${id}-station`, x, y, z, boxes };
}

function plant(x: number, z: number, seed: number, market: boolean): CubeArt[] {
  const y = springHeightAt(x, z), h = market ? 2.86 : .52;
  const leaf = market ? 0x678d55 : 0x829750;
  const stem = market ? .30 : .12;
  const greenery = [craft(x, y + .08, z, stem, h, stem, timber, 'timber', 'outcrop')];
  if (market) obstruction(`citrus-trunk-${x}-${z}`, greenery[0]);
  for (const side of [-1, 1]) for (let band = 0; band < 2; band++) {
    const yp = y + h * (.55 + band * .31);
    const green = shade(leaf, .95 + hash(seed, side, band) * .22);
    greenery.push(craft(x + side * h * .20, yp, z - band * .13, .45 * h, .24 * h,
      .46 * h, green, 'cloth', 'outcrop', .57 * side));
    if (market) greenery.push(craft(x + side * .32, yp - .05, z - .26, .16, .16, .15,
      band === 0 ? 0xe3a04e : 0xd1843c, 'cloth', 'dressed'));
  }
  return greenery;
}

function orchardBed(id: IrrigationBed): PropGroup[] {
  const { x, z, width, depth } = irrigationPlots[id], ground = springHeightAt(x, z);
  const sideWalls = [-1, 1].map((side) => ({ x: x + side * width / 2, z, w: .46, d: depth }));
  const southWings = [-1, 1].map((side) => ({ x: x + side * (width / 4 + .63), z: z + depth / 2, w: 2.56, d: .45 }));
  const walls = [...sideWalls, ...southWings, { x, z: z - depth / 2, w: width + .47, d: .46 }];
  const edge = walls.map((piece, index): PropGroup => {
    const y = springHeightAt(piece.x, piece.z) - .12;
    const wall = craft(piece.x, y, piece.z, piece.w, .59, piece.d, sandstone, 'brick');
    obstruction(`${id}-bed-wall-${index}`, wall);
    return { id: `irrigation-bed-${id}-edge-${index}`, x: piece.x, y, z: piece.z, boxes: [
      wall, craft(piece.x, y + .47, piece.z, piece.w + .08, .13, piece.d + .08, plaster, 'stone', 'dressed'),
    ] };
  });
  const rows = [-2.43, 2.43].flatMap((dx, column) => {
    const px = x + dx;
    return Array.from({ length: 4 }, (_, row) => {
      const pz = z + (row - 1.5) * 1.83, y = springHeightAt(px, pz);
      return { id: `irrigation-${id}-row-${column}-${row}`, x: px, y, z: pz, boxes: [
        craft(px, y + .035, pz, 1.36, .10, 1.51, 0x795843, 'stone', 'dressed'),
        ...(id === 'market' ? plant(px, pz, column + row, true) : [
          ...plant(px - .27, pz - .25, column + row, false), ...plant(px + .29, pz + .28, column - row, false),
        ]),
      ] };
    });
  });
  return [...edge, ...rows, { id: `irrigation-${id}-sill`, x, z, y: ground, boxes: [
    craft(x, ground + .033, z + depth / 2, 2.3, .09, .71, pigments[id], 'tile', 'dressed'),
  ] }];
}

function pathPaving(id: string, a: Point, b: Point, width: number): PropGroup {
  const horizontal = a.z === b.z;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const rows = Math.ceil(length / 1.04), columns = Math.ceil(width / .93);
  const boxes: CubeArt[] = [];
  for (let i = 0; i < rows; i++) for (let column = 0; column < columns; column++) {
    const t = (i + .5) / rows, offset = ((column + .5) / columns - .5) * width;
    const x = a.x + (b.x - a.x) * t + (horizontal ? 0 : offset), z = a.z + (b.z - a.z) * t + (horizontal ? offset : 0);
    const y = springHeightAt(x, z), along = length / rows - .02, across = width / columns - .025;
    const teal = (column === 0 || column === columns - 1) && i % 4 === 2;
    boxes.push(craft(x, y + .014, z, horizontal ? along : across, .038, horizontal ? across : along,
      teal ? glaze : shade(plaster, .88 + hash(i, column, 21) * .14), 'tile', 'dressed'));
  }
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  return { id: `irrigation-path-${id}`, x, z, y: springHeightAt(x, z), boxes };
}

function workShade(id: string, x: number, z: number, color: number): readonly PropGroup[] {
  const y = springHeightAt(x, z), roof = y + 3.38, boxes: CubeArt[] = [], cloth: CubeArt[] = [];
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const px = x + side * 2.42, pz = z + edge * 1.27, foot = springHeightAt(px, pz);
      const post = craft(px, foot, pz, .26, roof - foot, .26, timber, 'timber');
      boxes.push(post, craft(px, foot, pz, .57, .35, .55, sandstone, 'brick', 'dressed'),
        craft(px, roof - .82, pz, .32, .10, .34, glaze, 'tile'));
      obstruction(`${id}-shade-${side}-${edge}`, post);
    }
    cloth.push(craft(x, roof - .10, z + side * 1.27, 5.23, .13, .16, timber, 'timber'));
  }
  for (let index = 0; index < 8; index++) {
    const px = x + (index - 3.5) * .66;
    for (const slope of [-1, 1]) cloth.push({ ...craft(px, roof - .08, z + slope * .7, .67, .08, 1.43,
      index % 3 === 0 ? plaster : color, 'cloth'), riseZ: slope * .18 });
  }
  return [{ id: `irrigation-${id}-pavilion`, x, y, z, boxes },
    { id: `irrigation-${id}-pavilion-roof`, x, y: roof, z, boxes: cloth, roof: true,
      cutaway: { width: 5.28, depth: 2.9, bottom: roof - .2 } }];
}

type Channel = keyof typeof irrigationChannels;
type Span = { channel: Channel; id: string; x: number; y: number; z: number; size: number; riseX?: number; riseZ?: number };

function channelSpans(channel: Channel, points: readonly Point[]): Span[] {
  return points.slice(1).flatMap((end, index) => {
    const start = points[index];
    const dx = end.x - start.x, dz = end.z - start.z;
    const length = Math.hypot(dx, dz), count = Math.ceil(length / 1.8);
    return Array.from({ length: count }, (_, cell): Span => {
      const t = (cell + .5) / count, x = start.x + t * dx, z = start.z + t * dz;
      const rise = springHeightAt(x + Math.abs(dx) * .5 / count, z + Math.abs(dz) * .5 / count)
        - springHeightAt(x - Math.abs(dx) * .5 / count, z - Math.abs(dz) * .5 / count);
      return { id: `irrigation-${channel}-${index}-${cell}`, channel, x, y: springHeightAt(x, z), z, size: length / count,
        ...(dx ? { riseX: rise } : { riseZ: rise }) };
    });
  });
}

const spans = (Object.keys(irrigationChannels) as Channel[]).flatMap((channel) => channelSpans(channel, irrigationChannels[channel]));

function strip(span: Span, color: number, filled: boolean, small = false, position = 0) {
  const { x, y, z, size, riseX, riseZ } = span;
  const rim = span.channel === 'header' ? 1.27 : .91;
  const alongX = riseX !== undefined, along = small ? .30 : size + .024, across = small ? .32 : filled ? rim - .32 : rim;
  const elevation = y + (small ? .112 : filled ? .086 : .025) + position * (riseX ?? riseZ ?? 0);
  return { ...craft(x + (alongX ? position * size : 0), elevation, z + (alongX ? 0 : position * size),
    alongX ? along : across, filled ? .020 : .067, alongX ? across : along, color, filled ? 'water' : 'stone'),
  riseX: riseX === undefined ? undefined : riseX * along / size, riseZ: riseZ === undefined ? undefined : riseZ * along / size };
}

export const irrigationArt: readonly PropGroup[] = [
  ...(Object.keys(irrigationStations) as Reach[]).map(structure),
  pathPaving('entry', { x: 76, z: 8.75 }, { x: 76, z: -.25 }, 3.1),
  pathPaving('turnouts', { x: 76, z: -.25 }, { x: 99, z: -.25 }, 3.1),
  pathPaving('nursery-access', { x: 79, z: -.25 }, { x: 79, z: -7 }, 2.25),
  pathPaving('citrus-access', { x: 96, z: -.25 }, { x: 96, z: -7 }, 2.25),
  ...workShade('nursery', 72.65, 2.75, 0xcd8e57), ...workShade('citrus', 99.1, 3.3, 0xb57752),
  ...orchardBed('seed'), ...orchardBed('market'),
  ...spans.map((span) => ({ ...span, boxes: [strip(span, span.channel === 'return' ? conduit : sandstone, false)] })),
];

export const irrigationSolids: readonly Monument[] = solids;

function gauge(id: Reach, state: Irrigation, guide: ReturnType<typeof irrigationGuide>): PropGroup {
  const { x, y, z } = boardAnchor(id), hue = pigments[id];
  const percent = id === 'inlet' ? guide.pressure : id === 'seed' ? guide.nursery :
    id === 'market' ? guide.citrus : state.cleared ? 100 : Math.min(100, 25 + state.backedUp / 2);
  const boxes: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const active = percent > i * 20;
    const caution = guide.warning && (id === 'inlet' || id === 'return') && active;
    boxes.push(craft(x + (i - 2) * .17, y + 1.15 + i * .17, z + .295,
      .14, .12, .084, caution ? danger : active ? hue : 0x534c37, caution ? 'lamp' : 'tile'));
  }
  const fixed = id === 'seed' || id === 'market';
  if (fixed && percent >= 100) boxes.push(craft(x + .25, y + 1.70, z, .48, .23, .070, hue, 'cloth'));
  if (id === 'return' && !state.cleared) {
    for (let i = 0; i < 4; i++) boxes.push(craft(x + (i - 1.5) * .22, y + .18, z - .58 + hash(i, 4, 11) * .12,
      .27, .11 + hash(i, 26, 3) * .09, .44, 0x78694a, 'stone', 'outcrop'));
  }
  return { id: `irrigation-${id}-live`, x, y, z, boxes };
}

export function irrigationEffects(state: Irrigation, tick: number, reducedMotion: boolean): PropGroup[] {
  const guide = irrigationGuide(state, tick);
  const gates = (Object.keys(irrigationStations) as Reach[]).map((id) => gauge(id, state, guide));
  if (!state.inletOpen) return gates;
  const flow = spans.flatMap((span, index): PropGroup[] => {
    const active = span.channel === 'header' || (span.channel === 'return' ? state.cleared || state.backedUp > 0 : state.gates[span.channel]);
    if (!active) return [];
    const boxes = [strip(span, span.channel === 'return' && state.backedUp > 0 ? 0x89965c : water, true)];
    if (!reducedMotion) boxes.push(strip(span, foam, true, true, ((tick / 74 + index * .08) % 1) - .5));
    return [{ ...span, id: span.id + '-water', boxes }];
  });
  return [...gates, ...flow];
}
