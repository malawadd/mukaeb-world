import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam, rock } from './orchardArtKit';
import { fittedMarsh, marshChevron, marshGroup, marshPigments as p, marshPost, marshReeds, marshRing } from './marshArtKit';
import { marshWaterLevel } from './marshArtReserve';
import { marshLayout as layout, marshWeights, type MarshIntake, type MarshOutcome, type MarshWeight } from './marshLayout';

export const marshIntakes = ['reed', 'stone'] as const;
export const marshGates = ['nursery', 'growers'] as const;
export const weightTint: Record<MarshWeight, number> = { cork: p.flax, clay: 0xbc7c6b, stone: p.blue };
export const bedTint: Record<MarshIntake, number> = { reed: p.celadon, stone: p.blue };
export const gateTint: Record<MarshOutcome, number> = { nursery: p.glaze, growers: p.gold };

function table(at: Position, w: number, h: number, tint: number, yaw = 0) {
  const boxes = [craft(0, h, 0, w, .156, 1.04, p.rattan, 'timber', 'dressed'),
    craft(0, h + .018, .509, w - .095, .111, .064, tint, 'tile', 'dressed'),
    craft(0, h * .40, 0, w * .69, .098, .67, p.timber, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    boxes.push(craft(side * (w * .416), 0, .009, .214, h, .86, p.timber, 'timber', 'dressed'));
  }
  return fittedMarsh(at, boxes, yaw);
}

function mouthFitting(at: Position, color: number, sign: number, gate: boolean) {
  const boxes = [craft(0, -.38, 0, 2.22, .39, 2.02, p.oyster, 'brick', 'dressed'),
    craft(0, -.25, sign * .29, 1.24, .15, 1.71, p.teal, 'tile', 'dressed'),
    craft(0, .026, -sign * .34, 2.18, .246, .291, p.limewash, 'brick', 'dressed')];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      boxes.push(craft(side * (.79 + i * .19), -.16, sign * (.562 - i * .439), .45, .82 + i * .36, .53,
        i % 2 ? p.chalk : p.oyster, 'brick', 'dressed'),
        craft(side * (.79 + i * .19), .67 + i * .36, sign * (.562 - i * .439), .49, .13, .59,
          i % 2 ? color : p.limewash, 'tile', 'dressed'));
    }
    boxes.push(craft(side * .743, .28, -.19 * sign, .20, gate ? 1.45 : 1.83, .21, p.timber, 'timber', 'dressed'),
      beam({ x: side * .74, y: .32, z: sign * .86 }, { x: side * .74, y: gate ? 1.65 : 2.08, z: -.19 * sign }, .101, .106, p.rattan));
  }
  return fittedMarsh(at, boxes);
}

function pumpStations() {
  return marshIntakes.flatMap((id, index) => {
    const at = layout.sluices[id], tint = bedTint[id], x = at.x + (index ? 1.33 : -1.33), z = at.z;
    const rim = { x, y: 0, z }, source = { x: at.x, y: -.02, z: 10.23 };
    return [marshGroup(`sluice-control-base-${id}`, rim, [craft(x, 0, z, .96, .31, 1.07, p.oyster, 'brick', 'dressed'),
      craft(x, .28, z, .48, 1.23, .49, p.timber, 'timber', 'dressed'),
      ...marshPost({ x: x + (index ? .47 : -.47), y: 0, z: z + .45 }, tint, .89)]),
    marshGroup(`sluice-mouth-${id}`, { ...source, y: .62 }, mouthFitting(source, tint, -1, false)),
    marshGroup(`sluice-dry-ring-${id}`, at, [...marshRing(at, .98, .78, tint, .098), ...marshChevron(at, Math.PI, .76, tint)], true)];
  });
}

function launchDock() {
  const at = { x: 0, y: -.079, z: 10.36 };
  const pieces = [craft(0, -.26, -.34, 2.36, .34, 1.64, p.timber, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    pieces.push(craft(side * 1.34, -.36, -.26, .19, .67, 1.68, p.rattan, 'timber', 'dressed'),
      craft(side * 1.43, -.22, -.82, .239, 1.21, .239, p.timber, 'timber', 'dressed'),
      craft(side * 1.43, .88, -.82, .31, .18, .30, p.flax, 'cloth', 'dressed'));
  }
  for (let i = 0; i < 6; i++) pieces.push(craft(0, .072, .43 - i * .271, 2.40, .102, .265,
    shade(p.rattan, .89 + hash(i, 19, 53) * .22), 'timber', 'dressed'));
  const counter = { ...layout.launch, x: 1.60, z: layout.launch.z + .15 };
  return [marshGroup('survey-launch-dock', at, fittedMarsh(at, pieces)),
    marshGroup('launch-counter', { ...counter, y: .60 }, [
      ...table(counter, 2.19, .83, p.glaze), ...pottery(counter.x + .44, .97, counter.z - .31, .38, p.blue),
      craft(counter.x - .45, .983, counter.z + .07, .53, .08, .43, p.flax, 'cloth', 'dressed', .17),
    ])];
}

function shellTables() {
  const groups: PropGroup[] = [];
  for (const [side, rack] of [['south', layout.rack], ['north', layout.releaseRack]] as const) {
    for (const weight of marshWeights) {
      const at = { ...rack[weight], z: rack[weight].z + (side === 'south' ? .48 : -.48) };
      groups.push(marshGroup(`clacker-bed-${side}-${weight}`, { ...at, y: .51 }, [
        ...table(at, 1.69, .58, weightTint[weight]), ...pottery(at.x - .51, .735, at.z + .097, .31, p.teal),
      ]));
    }
  }
  return groups;
}

function reefMarkers() {
  return layout.reefs.map(({ markX: x, markZ: z }, index) => {
    const at = { x, z, y: marshWaterLevel + .018 }, mark = index === 1 ? p.gold : p.glaze;
    const boxes: CubeArt[] = [];
    for (const side of [-1, 1]) {
      const post = { x: x + side * 1.84, z: z + .12, y: -.83 };
      boxes.push(...marshPost(post, mark, .83), craft(post.x, .64, post.z, .32, .13, .326, p.flax, 'cloth', 'dressed'));
    }
    boxes.push(...marshChevron(at, Math.PI, 1.04, mark), ...marshRing(at, 1.38, .74, mark, .053));
    return marshGroup(`reed-gap-guide-${index}`, { ...at, y: .254 }, boxes);
  });
}

function northGateHouses() {
  return marshGates.flatMap(id => {
    const at = layout.gates[id], tint = gateTint[id];
    const mouth = { ...layout.outlets[id], z: layout.outlets[id].z + .50 };
    const bank = { x: at.x, y: 0, z: -17.03 };
    const rocks = rock(bank.x, -.08, bank.z + 2.06, 4.79, 2.10, 1.24, p.chalk, id === 'nursery' ? 29 : 34);
    for (const sign of [-1, 1]) {
      const x = bank.x + sign * 1.63;
      rocks.push(craft(x, .02, bank.z - .57, .52, 2.78, .52, p.chalk, 'brick', 'dressed'),
        craft(x, 2.73, bank.z - .57, .61, .20, .64, p.teal, 'tile', 'dressed'),
        ...marshPost({ x: bank.x + sign * 2.19, y: -.02, z: at.z - .68 }, tint, 1.03));
    }
    for (let i = 0; i < 6; i++) {
      const x = bank.x + (i - 2.5) * .56, y = 2.78 + Math.sin((i + .5) / 6 * Math.PI) * .72;
      rocks.push(craft(x, y, bank.z - .59, .62, .39, .51, p.chalk, 'brick', 'dressed'),
        craft(x, y - .09, bank.z - .29, .595, .105, .168, tint, 'tile', 'dressed'));
    }
    return [marshGroup(`release-mouth-${id}`, { ...mouth, y: .64 }, mouthFitting(mouth, tint, 1, true)),
      marshGroup(`north-gate-house-${id}`, { ...bank, y: 1.57 }, rocks),
      marshGroup(`north-gate-guide-${id}`, at, [...marshRing(at, 1.08, .91, tint, .112), ...marshChevron(at, 0, .86, tint, .104)], true)];
  });
}

function porch() {
  const at = { x: 15.69, y: 0, z: 14.01 }, boxes: CubeArt[] = [];
  for (const x of [-1.40, 1.40]) for (const z of [-1.54, 1.54]) {
    boxes.push(craft(x, -.04, z, .49, .17, .50, p.peat, 'stone', 'dressed'),
      craft(x, .11, z, .141, 2.89 + z * .12, .184, p.timber, 'timber', 'dressed'),
      beam({ x, y: 2.45, z }, { x, y: 2.98, z: z - Math.sign(z) * .75 }, .082, .091, p.rattan));
  }
  for (let i = 0; i < 8; i++) {
    const z = (i - 3.5) * .426;
    boxes.push(craft(0, 2.95 + z * .12, z, 3.26, .147, .471, i % 3 ? p.flax : p.glaze, 'cloth', 'dressed'),
      craft(1.52, 2.86 + z * .12, z, .19, .19, .426, i % 3 ? p.glaze : p.gold, 'cloth', 'dressed'));
  }
  const native = fittedMarsh(at, boxes, -.21);
  native.push(...table({ ...at, x: at.x + .67 }, 1.64, .79, p.teal, -.24),
    ...marshReeds({ ...at, x: at.x + 2.19 }, 1.34, 805, true));
  return marshGroup('long-bank-woven-lookout', { ...at, y: 1.59 }, native);
}

export function marshArtStations() {
  return [...pumpStations(), ...launchDock(), ...shellTables(), ...reefMarkers(), ...northGateHouses(), porch()];
}
