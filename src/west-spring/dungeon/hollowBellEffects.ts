import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { hollowBedDim, hollowShade as shutterDim } from './hollowBellAnimal';
import type { HollowExpedition } from './hollowBellPlay';
import { hollowBrass, hollowGroup, hollowShade, hollowStone, hollowTints, hollowViolet, pale } from './hollowBellScenery';
import type { HollowBellState } from './hollowBellState';
import { hollowLayout as layout, hollowSides } from './hollowLayout';
import { marshChevron, marshRing } from './marshArtKit';
import { beam } from './orchardArtKit';

const amber = 0xeed29a, nut = 0xaa7b67, mint = 0xa4cc93, eye = 0x463d53;

function veilKite({ kite, tick }: HollowBellState, reduced: boolean) {
  const active = kite.phase !== 'roost', pulse = reduced ? .35 : tick * (kite.phase === 'chase' ? .48 : .26);
  const swing = active ? Math.sin(pulse) * .80 : .10;
  const pose = { ...kite, y: kite.y + (active && !reduced ? .07 * Math.cos(pulse * .92) : 0), yaw: kite.heading };
  const local: CubeArt[] = [craft(0, .03, -.07, .58, .48, .91, 0xbe9077, 'cloth', 'outcrop'),
    craft(0, .30, .48, .49, .43, .51, 0xd5b996, 'cloth', 'dressed'),
    craft(0, .398, .72, .15, .15, .16, nut, 'cloth', 'outcrop'),
    craft(0, -.03, -.63, .31, .15, .39, shade(pale, .82), 'cloth', 'outcrop')];
  for (const side of [-1, 1]) {
    local.push(craft(side * .19, .52, .575, .09, .09, .10, eye, 'tile', 'dressed'),
      { ...craft(side * .16, .671, .41, .15, kite.phase === 'listening' ? .49 : .38, .15, pale, 'cloth', 'outcrop', side * .16), riseX: side * .083 },
      craft(side * .173, .80, .489, .079, .20, .06, 0xb87979, 'cloth', 'outcrop'));
    for (let i = 0; i < 4; i++) {
      const span = .25 + i * .34, tip = { x: side * (span + .27), y: .28 + swing * span * .72, z: -.75 + i * .11 };
      const root = { x: side * span, y: .28 + swing * (span - .21) * .72, z: .11 - .047 * i };
      local.push(beam(root, tip, .53 + i * .043, .099, i % 2 ? 0xd2bbcd : 0xecd6cf, 'cloth'),
        beam({ ...root, y: root.y + .04 }, { ...tip, y: tip.y + .045 }, .056, .081, nut, 'cloth'));
    }
  }
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, pose, local);
  if (kite.phase === 'listening' || kite.phase === 'chase') boxes.push(...marshRing({ x: kite.x, z: kite.z, y: .051 },
    1.27, .99, kite.phase === 'chase' ? 0xf29b80 : amber, .102, 14));
  return hollowGroup('veil-kite', pose, boxes);
}

function flowers(state: HollowBellState, reduced: boolean) {
  return hollowSides.map((side, wing) => {
    const at = { ...layout.beds[side], y: 0 }, tint = hollowTints[side];
    const pollinated = state.visits >= 2 || state.visits === 1 && state.pair === side;
    const boxes: CubeArt[] = [];
    for (let i = 0; i < 8; i++) {
      const x = at.x + (i % 4 - 1.5) * .57, z = at.z + (Math.floor(i / 4) - .5) * .82;
      const height = .41 + (i % 3) * .15, wobble = reduced ? 0 : Math.sin(i + state.tick * .053) * .098;
      const bloom = { x: x + wobble, z, y: .33 + height };
      boxes.push(beam({ x, z, y: .28 }, bloom, .105, .10, 0x788f7f, 'cloth'),
        ...[-1, 1].map(sign => craft(bloom.x + sign * .16, bloom.y, z, .235, .117, .31,
          pollinated ? mint : wing ? 0xe8c0ab : 0xd3c3e3, 'cloth', 'outcrop', sign * .38)),
        craft(bloom.x, bloom.y + .016, z + .028, .146, .123, .128, pollinated ? amber : tint, 'lamp', 'dressed'));
    }
    const dim = hollowBedDim(state, side), active = state.pair === side;
    const floor = { x: at.x, z: at.z + 1.6, y: .03 };
    boxes.push(...marshRing(floor, active ? .82 : .66, .44, pollinated ? mint : dim ? tint : hollowViolet, .077, 12));
    if (active) boxes.push(...marshChevron({ ...floor, z: floor.z + .94 }, Math.PI, .65, tint));
    return hollowGroup(`${side}-flowers`, at, boxes);
  });
}

function apparatus(state: HollowBellState) {
  return hollowSides.flatMap(side => {
    const point = layout.shutters[side], bell = layout.bells[side], gate = layout.gates[side], sample = layout.samples[side];
    const tint = hollowTints[side], dim = shutterDim(state, side), shut = state.phase === 'survey';
    const dark = dim ? hollowShade : shade(tint, .79);
    const cloth: CubeArt[] = [];
    for (let i = 0; i < 6; i++) cloth.push(craft(point.x + (i - 2.5) * .22, dim ? .92 : 1.64, point.z - .55,
      .231, dim ? 1.29 : .62, .13, i % 2 ? dark : shade(dark, .92), 'cloth', 'dressed'));
    cloth.push(craft(point.x, 2.24, point.z - .55, 1.60, .14, .21, hollowBrass, 'timber', 'dressed'),
      craft(point.x, .45, point.z + .43, .21, .19, .13, dim ? mint : tint, 'lamp', 'dressed'));
    const closed = shut ? Array.from({ length: 9 }, (_, i) => craft(gate.x + (i - 4) * .399, .02, gate.z,
      .387, 3.52, .27, i % 2 === 0 ? hollowShade : hollowStone, 'timber', 'dressed')) : [];
    const bellTint = state.bell?.side === side && state.tick - state.bell.at < 115 ? amber : hollowBrass;
    const speaker = [craft(bell.x, 1.01, bell.z, .43, 1.07, .41, bellTint, 'tile', 'outcrop'),
      craft(bell.x, .87, bell.z, .62, .21, .52, bellTint, 'tile', 'dressed'),
      craft(bell.x, .63, bell.z, .14, .21, .15, hollowShade, 'timber', 'dressed')];
    if (state.bell?.side === side && state.tick - state.bell.at < 60) speaker.push(...marshRing({ ...bell, y: .047 }, 1.35, .93, amber, .076, 14));
    const sampleTile = craft(sample.x, .047, sample.z + .98, .42, .053, .38, state.samples[side] ? mint : tint, 'lamp', 'dressed');
    return [hollowGroup(`${side}-powered-shutter`, { ...point, y: 1.38 }, cloth),
      hollowGroup(`${side}-closed-door`, { ...gate, y: 1.75 }, closed), hollowGroup(`${side}-ringing-bell`, { ...bell, y: 1.1 }, speaker),
      hollowGroup(`${side}-survey-status`, { ...sample, y: .07 }, [sampleTile], true)];
  });
}

function crew({ helper, tick }: HollowBellState, reduced: boolean) {
  const tender = helper ?? { x: -6, z: -5.48, y: 0, heading: 0 };
  const keeper = { x: 1.9, z: 11.82, y: 0, heading: -.65 };
  const jobs = [{ id: 'neris', at: tender, color: 0x537c8b, active: !!helper }, { id: 'samir', at: keeper, color: 0xb07868, active: false }];
  return jobs.map(({ id, at, color, active }) => {
    const boxes: CubeArt[] = [];
    paintCitizen(boxes, { ...at, yaw: at.heading }, color, 0xc79675,
      { stride: reduced || !active ? 0 : Math.sin(tick * .18) * .58, wave: .19, working: !active });
    return hollowGroup(`crew-${id}`, at, boxes);
  });
}

function seedLot({ hollow, player }: HollowExpedition) {
  const { stock } = hollow;
  if (stock.kind === 'delivered') return [];
  const held = stock.carrier === 'guest';
  const at: Position = held ? { x: player.x + Math.sin(player.yaw) * .74, z: player.z + Math.cos(player.yaw) * .74, y: player.y + .92 }
    : { ...stock, y: stock.kind === 'bed' || stock.kind === 'mature' ? .33 : .09 };
  const tint = hollow.supply === 'growers' ? mint : amber;
  const boxes = [craft(at.x, at.y, at.z, 1.02, .18, .74, hollowBrass, 'timber', 'dressed'),
    craft(at.x, at.y + .145, at.z, .96, .09, .67, hollowShade, 'stone', 'dressed')];
  for (const x of [-.31, 0, .31]) boxes.push(craft(at.x + x, at.y + .24, at.z, .22, .30, .35, tint, 'cloth', 'outcrop'),
    craft(at.x + x, at.y + .54, at.z, .12, .08, .16, tint, stock.kind === 'mature' || stock.kind === 'proof' ? 'lamp' : 'cloth'));
  return [hollowGroup('seed-lot', at, boxes)];
}

export function hollowEffects(world: HollowExpedition, reduced: boolean): PropGroup[] {
  return [...apparatus(world.hollow), ...flowers(world.hollow, reduced), veilKite(world.hollow, reduced), ...seedLot(world), ...crew(world.hollow, reduced)];
}
