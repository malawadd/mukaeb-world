import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import { sandstoneFin } from './cliffArt';
import { buildIntakeBuildings } from './intakeBuildings';
import { intakeConnector, intakePaths, intakeSites } from './intakeLayout';
import { paveIntakeWalk } from './intakePaving';
import { buildIntakeWater } from './intakeWater';
import type { SurfaceArt } from './renderers/surfaceArt';
import { joinArchitecture, tiledFloor } from './stonework/domestic';
import { piece, pigment, solid, type Architecture, type GroundHeight, type MasonrySolid, type PropGroup } from './stonework/masonry';

function checkwalkGuards(path: readonly Position[], ground: GroundHeight, width: number): Architecture {
  const art: PropGroup[] = [], solids: MasonrySolid[] = [];
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i], dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
    const boxes: CubeArt[] = [], yaw = Math.atan2(dx, dz);
    const steps = Math.ceil(length / 1.48);
    const ux = dx / length, uz = dz / length;
    const at = (row: number, offset: number) => ({
      x: from.x + dx * row / steps + uz * offset,
      z: from.z + dz * row / steps - ux * offset,
    });
    for (let row = 0; row < steps; row++) {
      if (row === 0 || row === steps - 1 || (i === 2 || i === path.length - 1) && row < 2
        || i === 1 && row >= steps - 2) continue;
      const atBank = at(row + .5, width / 2 + .72), foot = ground(atBank.x, atBank.z) - .16;
      const rail = piece(atBank.x, foot, atBank.z, .56, .92, length / steps + .085, pigment.body, 'brick', undefined, yaw);
      boxes.push(rail, piece(atBank.x, foot + .80, atBank.z, .71, .20, length / steps + .048, pigment.cap, 'stone', 'dressed', yaw));
      const sine = Math.abs(ux), cosine = Math.abs(uz), { x, z, w, h, d } = rail, span = d / 3;
      for (const section of [-1, 0, 1]) {
        solids.push(solid(`intake-north-checkwalk-rail-${i}-${row}-${section}`, piece(x + ux * section * span, foot,
          z + uz * section * span, w * cosine + span * sine, h + .07, w * sine + span * cosine, pigment.body, 'brick')));
      }
    }
    const x = (from.x + to.x) / 2, z = (from.z + to.z) / 2;
    art.push({ id: `spring-intake-north-checkwalk-guards-${i}`, x, y: ground(x, z), z, boxes });
  }
  return { art, solids };
}

function pulleyWheel(id: string, center: Position, radius: number): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const { x, y, z } = center, count = 18;
  for (const side of [-.09, .09]) for (const ring of [radius, radius * .65]) {
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      vertices.push({ x: x + side, y: y + Math.cos(angle) * ring, z: z + Math.sin(angle) * ring });
    }
  }
  const span = count * 2;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count, tone = shade(0xb88144, .87 + hash(i, 89) * .25);
    indices.push(i, next, i + count, next, next + count, i + count,
      i + span, i + count + span, next + span, next + span, i + count + span, next + count + span,
      i, i + span, next, next, i + span, next + span);
    faceColors.push(tone, tone, tone, tone, 0x754b38, 0x97683f);
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3, dy = Math.cos(angle), dz = Math.sin(angle), cursor = vertices.length;
    for (const along of [.10, radius * .72]) for (const across of [-.075, .075]) {
      vertices.push({ x: x - .098, y: y + along * dy + across * dz, z: z + along * dz - across * dy });
    }
    indices.push(cursor, cursor + 1, cursor + 2, cursor + 1, cursor + 3, cursor + 2);
    faceColors.push(0xb17946, 0xe0a76a);
  }
  return { id: `spring-intake-${id}`, vertices, indices, faceColors, sortAt: center, doubleSided: true };
}

function counterweight(ground: GroundHeight): Architecture & { surfaces: SurfaceArt[] } {
  const x = -42.96, z = -6.81, y = ground(x, z), top = y + 6.21;
  const boxes = [piece(x + .65, y - .31, z, .76, 6.68, 1.3, pigment.body, 'brick', 'dressed'),
    piece(x + .59, y + 4.9, z, .92, .36, 1.52, pigment.cap, 'stone', 'dressed'),
    piece(x + .09, top - .34, z, 2.52, .34, .88, pigment.plank, 'timber', 'dressed'),
    piece(x - .76, top - .12, z, .49, .29, 1.34, 0xbf8b4c, 'timber'),
    { ...piece(x + .12, y + 4.48, z + .37, 1.72, .29, .205, pigment.plank, 'timber'), riseX: -1.77 },
    { ...piece(x + .12, y + 4.48, z - .37, 1.72, .29, .205, pigment.plank, 'timber'), riseX: -1.77 },
    piece(x - .60, y + .70, z, 1.74, 2.02, 1.53, 0xa6723b, 'stone', 'outcrop'),
    piece(x - .60, y + 1.08, z, 1.79, .87, 1.57, 0xd2a154, 'tile', 'dressed'),
    piece(x - .57, y + 2.48, z, 1.45, .31, 1.32, 0xb6864a, 'tile', 'outcrop'),
    piece(x - .59, y + 2.78, z, .61, .27, .68, pigment.dark, 'timber', 'dressed')];
  for (const offset of [-.51, -.17, .17, .51]) {
    boxes.push(piece(x - 1.06, y + 2.75, z + offset, .061, top - y - 3.09, .063, 0x584a37, 'timber'),
      piece(x - 1.499, y + 1.17, z + offset, .081, .73, .066, pigment.ash, 'tile'));
  }
  const arm = boxes[0], weight = boxes[6];
  const surfaces = [pulleyWheel('counterweight-main-wheel', { x: x - .88, y: top + .02, z }, .69),
    pulleyWheel('counterweight-small-wheel', { x: x - 1.11, y: top - .03, z }, .48)];
  return { art: [{ id: 'spring-intake-hanging-counterweight', x, y: y + 3.2, z, boxes }],
    solids: [solid('intake-counterweight-stand', arm), solid('intake-counterweight-stone', weight)], surfaces };
}

function gaugeLandmark(ground: GroundHeight): Architecture & { surfaces: SurfaceArt[] } {
  const { x, z } = intakeSites.highGauge;
  const px = x - 3.48, pz = z - .44, y = Math.max(12.85, ground(px, pz));
  const base = piece(px, y - .14, pz, 1.34, 1.02, 1.31, pigment.ash, 'brick', 'dressed');
  const boxes = [base, piece(px, y + .86, pz, 1.50, .169, 1.48, pigment.cap, 'stone', 'dressed'),
    piece(px, y + 1.004, pz, .22, 2.52, .26, pigment.glaze, 'timber'),
    piece(px, y + 2.33, pz, 1.26, .054, .162, pigment.plank, 'timber')];
  return { art: [{ id: 'spring-intake-brass-gauge', x: px, y, z: pz, boxes }], solids: [solid('intake-high-gauge-pedestal', base)],
    surfaces: [pulleyWheel('upper-open-brass-gauge', { x: px, y: y + 3.30, z: pz }, .87)] };
}

function canyonBack(ground: GroundHeight): SurfaceArt[] {
  return [[-76.93, -23, 11.3, 12.8, 11.3, -.33], [-71.65, -35, 12.61, 12.63, 9.65, .47], [-62.79, -35.05, 9.84, 10.14, 8.67, -.2]]
    .map(([x, z, w, h, d, yaw], i) => {
      const y = Math.min(ground(x, z), ground(x + w * .3, z + d * .38), ground(x - w * .3, z - d * .38));
      return sandstoneFin(`spring-intake-backcliff-${i}`, x, y - 1, z, w, h + 1, d, yaw, 79 + i);
    });
}

export function buildCliffIntake(ground: GroundHeight): Architecture & { surfaces: SurfaceArt[] } {
  const water = buildIntakeWater(ground), tower = counterweight(ground), gauge = gaugeLandmark(ground);
  const yard = tiledFloor('intake-lower-workcourt', -41.2, 3.04, 8.73, 10.29, ground, true);
  const art = joinArchitecture([buildIntakeBuildings(ground), water, tower, gauge,
    checkwalkGuards(intakePaths.upperWalk, ground, 5.28),
    { art: [{ ...yard, boxes: yard.boxes.map((box) => ({ ...box, y: box.y - .026 })) }], solids: [] }]);
  const roads = [paveIntakeWalk('street-fork', intakeConnector, ground, { width: 4.30 }),
    paveIntakeWalk('entrance', intakePaths.approach, ground), paveIntakeWalk('graded-road', intakePaths.switchback, ground),
    paveIntakeWalk('south-maintenance', intakePaths.southBank, ground, { service: true, width: 5.28, cutIn: 2.84 }),
    paveIntakeWalk('north-checkwalk', intakePaths.upperWalk, ground, { service: true, width: 5.28, cutIn: 1.48 })];
  return { ...art, surfaces: [...water.surfaces, ...tower.surfaces, ...gauge.surfaces, ...canyonBack(ground), ...roads.flat()] };
}
