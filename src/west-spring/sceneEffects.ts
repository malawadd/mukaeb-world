import { box, placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Point } from '../free-roam/sim/types';
import { workingMukaebs } from './instanceArt';
import { archiveWorkOrder, crownWorkOrder, lanternWorkOrder, marshWorkOrder, orchardWorkOrder, waterShareOrder } from './instanceWork';
import { kilnSmoke } from './kilnCourt';
import { ashglassAftermath } from './dungeon/kilnHubArt';
import { orchardAftermath } from './dungeon/orchardHubArt';
import { lanternFreightStacks } from './dungeon/lanternHubArt';
import { loomAftermath } from './dungeon/loomHubArt';
import { gorgeDispatchArt } from './dungeon/gorgeHubArt';
import { crownAftermath } from './dungeon/crownHubArt';
import { marshAftermath } from './dungeon/marshHubArt';
import { hollowAftermath } from './dungeon/hollowBellHubArt';
import { threadglassAftermath } from './dungeon/threadglassHubArt';
import { commonDrawAftermath } from './dungeon/commonDrawHubArt';
import { mothglassAftermath } from './dungeon/mothglassHubArt';
import { undertowAftermath } from './dungeon/vaultHubArt';
import { reedmereMotion } from './reedmere';
import { irrigationGuide } from './quest/irrigation';
import { irrigationEffects } from './quest/irrigationArt';
import { questActors } from './quest/questActors';
import { questDestination } from './quest/questBook';
import { questProps } from './quest/questProps';
import { questResponses } from './quest/questResponses';
import { guideSpring, type SpringWorld } from './simulation';
import { springHeightAt } from './terrain';
import { villageEffects } from './villageArt';
import { waterMotion } from './waterworks';

const green = 0x50834d, jade = 0x3c9a83, cream = 0xe3c194;
const rills = {
  garden: { x: -18.65, from: 6.5, to: 15.5, width: .54 },
  orchard: { x: 27.88, from: -16.0, to: -24.3, width: .50 },
};

function rill(ground: typeof rills.garden, active: boolean, seconds: number): PropGroup[] {
  const { x, from, to, width } = ground;
  const span = Math.abs(from - to), count = Math.ceil(span / 1.8), sign = Math.sign(to - from);
  return Array.from({ length: count }, (_, i) => {
    const z = from + sign * (i + .5) * span / count, y = springHeightAt(x, z);
    const size = span / count;
    const grade = springHeightAt(x, z + size / 2) - springHeightAt(x, z - size / 2);
    const seam = { riseZ: grade };
    const pieces = [{ ...craft(x, y + .018, z, width + .3, .058, size + .035, cream, 'stone'), ...seam },
      { ...craft(x, y + .076, z, width, .026, size + .035, active ? 0x37aca0 : 0x717052, active ? 'water' : 'stone'), ...seam }];
    if (active) {
      const flow = (seconds * .62 + i * .21) % 1;
      const offset = (flow - .5) * size;
      const py = y + offset / size * grade;
      pieces.push({ ...craft(x, py + .104, z + sign * offset, width * .68, .014, .36, 0xb3e4c7, 'water'), riseZ: grade * .21 });
    }
    return { id: `spring-water-rill-${x}-${i}`, x, y, z, boxes: pieces };
  });
}

const residents = [
  { id: 'amira', a: { x: 5.8, z: 21.1 }, b: { x: 6.8, z: 20.25 }, tone: jade },
  { id: 'herb-tender', a: { x: -18.6, z: 13.25 }, b: { x: -19.0, z: 15.45 }, tone: 0xa86949 },
  { id: 'picker', a: { x: 24.85, z: -21.8 }, b: { x: 25.45, z: -23.75 }, tone: green },
  { id: 'packer', a: { x: 19.67, z: 12.0 }, b: { x: 20.25, z: 13.3 }, tone: 0xaf7d48 },
];

function resident({ id, a, b, tone }: typeof residents[number], step: number, reduced: boolean, speaking: boolean): PropGroup {
  const phase = ((step + tone) % 1320) / 1320;
  const stride = phase > .37 && phase < .55 || phase > .84;
  const t = speaking ? 0 : Math.max(0, Math.min(1, (phase - .37) / .18, (1 - phase) / .16));
  const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = springHeightAt(x, z);
  const swing = reduced ? 0 : Math.sin(step * .13);
  const yaw = id === 'amira' ? -.80 : Math.atan2(b.x - a.x, b.z - a.z) + (phase > .84 ? Math.PI : 0);
  const boxes: CubeArt[] = [];
  paintCitizen(boxes, { x, y, z, yaw }, tone, 0xc69673,
    { stride: stride && !speaking ? swing * .54 : 0, wave: speaking ? 0 : .11 + swing * .068, working: !stride && !speaking });
  return { id, x, y, z, boxes };
}

function crop(world: SpringWorld): PropGroup {
  const { x, y, z, yaw } = world.player;
  const color = world.branch === 'orchard' ? 0xd79948 : 0x87b34b;
  const offset = .78, reach = .79;
  const boxes: CubeArt[] = [];
  const local = [box(0, offset - .16, reach, .77, .29, .51, 0xa5723b), box(0, offset + .12, reach, .81, .078, .55, 0xcda272)];
  for (let i = 0; i < Math.min(5, world.units); i++) local.push(box((i % 3 - 1) * .24, offset + .18, reach - .11 + Math.floor(i / 3) * .31,
    .17, .18, .18, color));
  placeBoxes(boxes, { x, y, z, yaw }, local);
  return { id: 'spring-produce', x, y, z, boxes };
}

function guide(at: Point): PropGroup {
  const x = at.x, z = at.z, y = springHeightAt(x, z);
  return { id: 'spring-objective', x, y: y + 3.35, z, boxes: [
    craft(x, y + 2.86, z, .32, .45, .29, 0xf9c971, 'lamp', 'dressed', Math.PI / 4),
    craft(x, y + 2.88, z, .20, .37, .42, 0xffdf9b, 'lamp', 'dressed', Math.PI / 4),
  ] };
}

export function springEffects(world: SpringWorld, reduced: boolean, showGuide: boolean): PropGroup[] {
  const active = world.stage === 'harvest' || world.stage === 'pack' || world.stage === 'done';
  const seconds = reduced ? 0 : world.tick / 60;
  const effects = [
    ...questActors(world, reduced), ...questResponses(world, reduced), ...questProps(world),
    ...irrigationEffects(world.irrigation, world.tick, reduced),
    ...(world.player.x < -39 && world.player.z > 31 ? reedmereMotion(world.tick, reduced) : []),
    ...workingMukaebs(world.tick, reduced, orchardWorkOrder(world.book.flags), lanternWorkOrder(world.book.flags), crownWorkOrder(world.book),
      marshWorkOrder(world.book), archiveWorkOrder(world.book), waterShareOrder(world.book)),
    ...undertowAftermath(world.book, world.tick, reduced),
    ...ashglassAftermath(world.book),
    ...orchardAftermath(world.book, world.tick, reduced),
    ...lanternFreightStacks(world.book),
    ...loomAftermath(world.book),
    ...gorgeDispatchArt(world.book, world.tick, reduced),
    ...crownAftermath(world.book, world.tick, reduced),
    ...marshAftermath(world.book, world.tick, reduced, world.firstDraw),
    ...hollowAftermath(world.book, world.tick, reduced),
    ...threadglassAftermath(world.book),
    ...commonDrawAftermath(world.book, world.tick, reduced),
    ...mothglassAftermath(world.book, world.tick, reduced),
    ...kilnSmoke(seconds),
    ...villageEffects(world, reduced),
    ...waterMotion(seconds),
    ...rill(rills.garden, active && world.branch === 'garden', seconds),
    ...rill(rills.orchard, active && world.branch === 'orchard', seconds),
    ...residents.map((entry) => resident(entry, world.tick, reduced, world.opened && world.stage === 'meet' && entry.id === 'amira')),
  ];
  const objective = world.book.tracked === 'waterworks' && world.book.flags.irrigationAccepted && !world.book.flags.irrigationProved
    ? irrigationGuide(world.irrigation, world.tick).next : questDestination(world.book, world.player);
  const destination = showGuide && (objective ?? guideSpring(world));
  if (destination) effects.push(guide(destination));
  if (world.stage === 'pack') effects.push(crop(world));
  return effects.filter(group => Math.hypot(group.x - world.player.x, group.z - world.player.z) < 118);
}
