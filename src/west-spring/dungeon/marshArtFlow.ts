import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { fittedMarsh, marshChevron, marshGroup, marshPigments as p, marshReeds, marshRing } from './marshArtKit';
import { marshWaterLevel } from './marshArtReserve';
import { bedTint, gateTint, marshGates, marshIntakes, weightTint } from './marshArtStations';
import { marshLayout as layout, marshSign, marshWeights, type MarshIntake, type MarshOutcome, type MarshWeight } from './marshLayout';
import { marshCurrent } from './marshRaft';
import type { MarshState } from './marshState';

function shellShape(weight: MarshWeight, size: number) {
  const tint = weightTint[weight], heavy = weight === 'stone', light = weight === 'cork';
  const w = (light ? .43 : .49) * size, h = (light ? .205 : heavy ? .34 : .27) * size;
  const shapes = [craft(0, 0, 0, w, h, w * (heavy ? .99 : .88), tint, heavy ? 'stone' : light ? 'timber' : 'tile', 'outcrop'),
    craft(0, h * .64, 0, w * .73, h * .46, w * .68, shade(tint, 1.18), 'tile', 'dressed'),
    craft(0, h + .058 * size, -.081 * size, .147 * size, .093 * size, .124 * size, p.timber, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    shapes.push(craft(side * w * .27, h * .19, -.029 * size, .071 * size, .067 * size, w * .91,
      light ? p.flax : p.copper, 'cloth', 'dressed'));
  }
  for (let i = 0; i < (light ? 1 : heavy ? 3 : 2); i++) shapes.push(craft((i - .5) * .094 * size, h * 1.11,
    .055 * size, .083 * size, .043 * size, .072 * size, p.limewash, 'tile', 'dressed'));
  return shapes;
}

function shells(state: MarshState, reduced: boolean) {
  const { shell, phase, tick } = state, onNorth = phase === 'release' || phase === 'clear';
  const rack = onNorth ? layout.releaseRack : layout.rack;
  const held = Object.values(state.held);
  const groups = marshWeights.flatMap(weight => held.includes(weight) || shell?.weight === weight ? [] :
    [marshGroup(`rack-clacker-${weight}`, { ...rack[weight], y: .69 }, fittedMarsh({ ...rack[weight],
      y: .741, z: rack[weight].z + (onNorth ? -.48 : .48) }, shellShape(weight, 1.21), .12))]);
  if (!shell) return groups;
  const motion = reduced || shell.status !== 'drifting' ? 0 : Math.sin(tick * .19) * .039;
  const at = { ...shell, y: marshWaterLevel + .072 + motion };
  const color = shell.status === 'snagged' ? p.peril : p.flax, drift = reduced ? .6 : (tick * .043) % 1;
  const outlines = [...marshRing({ ...at, y: at.y + .015 }, .46 + drift * .32, .40 + drift * .28, color, .089, 13),
    ...marshRing({ ...at, y: at.y + .026 }, .92 + drift * .34, .69 + drift * .39, p.foam, .042, 13)
      .map(piece => ({ ...piece, alpha: .58 }))];
  const tilt = Math.atan2(shell.vx, shell.vz);
  const parts = fittedMarsh(at, shellShape(shell.weight, 1.18), tilt);
  groups.push(marshGroup('active-floating-clacker', { ...at, y: at.y + .18 }, [...parts, ...outlines]));
  return groups;
}

function pumpWheel(at: Position, radius: number, angle: number, tint: number, flowing: boolean) {
  const count = 12, boxes: CubeArt[] = [];
  const circle = (turn: number, span: number, z = at.z): Position => ({ x: at.x + Math.cos(turn) * span,
    y: at.y + Math.sin(turn) * span, z });
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count + angle, b = a + Math.PI * 2 / count;
    boxes.push(beam(circle(a, radius), circle(b, radius), radius * .22, radius * .19, i % 2 ? p.rattan : p.timber),
      beam(circle(a, radius * .86, at.z + radius * .12), circle(b, radius * .86, at.z + radius * .12),
        radius * .108, radius * .091, tint, 'tile'));
    if (i % 2 === 0) {
      const point = circle(a, radius * .96, at.z + .17 * radius);
      boxes.push(craft(point.x, point.y, point.z, radius * .17, radius * .149, radius * .19,
        flowing ? p.limewash : p.copper, 'tile', 'dressed'),
      beam(at, circle(a, radius * .79), radius * .106, radius * .113, p.timber));
    }
  }
  boxes.push(craft(at.x, at.y - radius * .19, at.z, radius * .40, radius * .39, radius * .52, p.copper, 'tile', 'dressed'),
    craft(at.x, at.y - radius * .11, at.z + radius * .31, radius * .23, radius * .23, radius * .15,
      flowing ? p.foam : p.oyster, flowing ? 'lamp' : 'tile', 'dressed'));
  return boxes;
}

function visiblePumps(state: MarshState, reduced: boolean) {
  return marshIntakes.flatMap(id => {
    const point = layout.sluices[id], at = { x: point.x + marshSign(id) * .63, y: 1.56, z: point.z - .16 };
    const open = state.sluice === id;
    const boxes = pumpWheel(at, 1.27, open ? reduced ? .61 : state.tick * .031 : .155, bedTint[id], open);
    const mouth = { x: point.x + marshSign(id) * .28, y: marshWaterLevel + .018, z: 9.42 };
    const start = { ...mouth, y: .52, z: mouth.z + 1.05 };
    const runoff = [beam(start, mouth, open ? 1.07 : .33, .14, open ? p.water : p.shadeWater, 'water')];
    for (let i = 0; i < (open ? 4 : 1); i++) {
      const t = reduced ? (i + .5) / 5 : (state.tick * .031 + i * .23) % 1;
      const z = start.z - t * (start.z - mouth.z), y = start.y - t * (start.y - mouth.y);
      runoff.push(craft(mouth.x + (i - 1.5) * .110, y + .066, z, open ? .49 : .15, .028, .061, p.foam, 'water', 'dressed'));
    }
    return [marshGroup(`turning-intake-wheel-${id}`, at, boxes), marshGroup(`intake-tongue-${id}`, mouth, runoff)];
  });
}

function drawRunoff(state: MarshState, reduced: boolean) {
  const chosen = state.shell?.side ?? state.sluice;
  const phase = state.phase, groups = [];
  for (let row = 0; row < 11; row++) {
    const z = 9.15 - row * 2.03, at = { x: 0, z, y: marshWaterLevel + .043 }, parts: CubeArt[] = [];
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 3.25 + (hash(row, i, 45) - .5) * .83;
      const obstructed = layout.reefs.some(reef => z > reef.minZ - .44 && z < reef.maxZ + .44 && x > reef.minX && x < reef.maxX);
      if (obstructed) continue;
      const rate = phase === 'crossing' ? marshCurrent(x, z, state.tick) : { x: x < 0 ? -.17 : .16, z: -.58 };
      const mask = phase === 'crossing' ? 1 : .61;
      const q = reduced ? .47 : ((state.tick * .011 + i * .371 + row * .43) % 1);
      const dx = rate.x * q * .59, dz = rate.z * q * .59;
      const onChosen = chosen ? marshSign(chosen) * x > 6.61 : false;
      const length = onChosen || phase === 'crossing' ? 1.32 + q * .35 : .59;
      const head = { x: x + dx + rate.x * length * .37, z: z + dz + rate.z * length * .41, y: at.y };
      parts.push({ ...beam({ x: x + dx, y: at.y, z: z + dz }, head, onChosen ? .098 : .053, .027,
        onChosen ? p.foam : p.mist, phase === 'crossing' ? 'lamp' : 'water'), alpha: (.40 + q * .28) * mask });
      if (phase === 'crossing' && i % 2 === 0) parts.push(...marshChevron(head, Math.atan2(rate.x, rate.z),
        .405, p.foam, .065).map(piece => ({ ...piece, alpha: .59 })));
    }
    groups.push(marshGroup(`measured-current-${row}`, at, parts));
  }
  return groups;
}

function branchRoots(state: MarshState) {
  return marshIntakes.map((side, i) => {
    const bed = layout.beds[side], fixed = state.intake === side;
    const tint = fixed ? p.foam : bedTint[side], at = { ...bed, y: marshWaterLevel + .051 };
    const boxes = [...marshRing(at, 1.70, 1.24, tint, fixed ? .083 : .108, 13)];
    if (!fixed) {
      boxes.push(craft(at.x, -.22, at.z, 1.16, .303, 1.23, p.mud, 'stone', 'outcrop'),
        ...marshReeds({ ...at, x: at.x + .15, y: -.089 }, .73, i * 63 + 599, true),
        ...marshReeds({ ...at, x: at.x - .58, z: at.z + .26, y: -.08 }, .83, i * 21 + 523));
    } else {
      boxes.push(...marshChevron({ ...at, z: at.z - .48 }, Math.PI, .71, p.foam, .146),
        ...marshChevron({ ...at, z: at.z + .41 }, Math.PI, .71, p.foam, .146));
    }
    return marshGroup(`live-intake-rootbed-${side}`, { ...at, y: .17 }, boxes);
  });
}

function channelChoice(state: MarshState, reduced: boolean) {
  const choice = state.shell?.side ?? state.sluice;
  if (state.phase !== 'intake' || !choice) return [];
  const sign = marshSign(choice), tint = bedTint[choice], parts: CubeArt[] = [];
  const current = (z: number) => {
    const span = Math.max(0, Math.min(11.45, (9.72 - z) * 1.47));
    const approach = Math.max(0, Math.min(1, (-z - 5) / 3.8));
    return { x: sign * (span * (1 - approach) + 8 * approach), z, y: marshWaterLevel + .103 };
  };
  const t = reduced ? .38 : state.tick * .011 % 1;
  for (let i = 0; i < 15; i++) {
    const z = 9.03 - (i + t) * 1.18, from = current(z), to = current(z - .66);
    parts.push({ ...beam(from, to, .065, .027, tint, 'lamp'), alpha: .68 });
    if (i % 3 === 1) parts.push(...marshChevron(to, Math.atan2(to.x - from.x, to.z - from.z), .52, p.foam, .070));
  }
  return [marshGroup('selected-clacker-current', { x: 0, z: .42, y: .18 }, parts)];
}

function releaseGates(state: MarshState, reduced: boolean) {
  return marshGates.map(side => {
    const at = layout.outlets[side], active = state.gate === side && (state.gateUntil > state.tick || state.outcome === side);
    const color = gateTint[side], parts: CubeArt[] = [];
    const y = active ? 1.13 : .03;
    for (let i = 0; i < 6; i++) {
      const x = at.x + (i - 2.5) * .26;
      parts.push(craft(x, y, at.z + .15, .199, .99, .202, i % 2 ? p.rattan : p.timber, 'timber', 'dressed'));
    }
    parts.push(craft(at.x, y + .61, at.z + .145, 1.55, .154, .243, active ? color : p.copper, 'tile', 'dressed'));
    if (active) {
      for (let i = 0; i < 5; i++) {
        const t = reduced ? (i + .3) / 5 : (state.tick * .021 + i * .2) % 1;
        const pos = { x: at.x + (i - 2) * .17, z: at.z + .89 - t * 1.66, y: marshWaterLevel + .062 };
        parts.push(...marshChevron(pos, Math.PI, .41, p.foam, .090));
      }
      const ratio = state.phase === 'clear' ? 1 : Math.max(0, Math.min(1, (state.gateUntil - state.tick) / 680));
      for (let i = 0; i < 6; i++) parts.push(craft(at.x + (i - 2.5) * .237, y + .65, at.z - .007,
        .168, .103, .067, i / 6 < ratio ? p.foam : p.peat, i / 6 < ratio ? 'lamp' : 'tile', 'dressed'));
    }
    return marshGroup(`north-sluice-moving-${side}`, { ...at, y: .77 }, parts);
  });
}

function firstTurn(state: MarshState) {
  if (state.phase !== 'crossing' || state.raft.checks !== 0) return [];
  const z = 8.4, y = marshWaterLevel + .074;
  const arrows = [-1.2, -2.7, -4.4, -5.9].flatMap((x, i) => marshChevron({ x, y, z: z - i * .35 }, -1.97, .78, p.celadon, .13));
  return [marshGroup('first-gap-bearing', { x: -3.7, z, y }, arrows)];
}

export function marshFlowArt(state: MarshState, reduced: boolean) {
  return [...drawRunoff(state, reduced), ...visiblePumps(state, reduced), ...shells(state, reduced),
    ...branchRoots(state), ...releaseGates(state, reduced), ...channelChoice(state, reduced), ...firstTurn(state)];
}
