import { box, placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import type { PropGroup } from '../free-roam/renderers/storybookKit';
import { instanceWork, type ArchiveWorkOrder, type CrownWorkOrder, type LanternWorkOrder, type MarshWorkOrder, type OrchardWorkOrder, type WaterShareWorkOrder, type WorkLoad } from './instanceWork';
import { springHeightAt } from './terrain';

const citizenScale = 1.23;

function bundle(kind: WorkLoad, color: number): CubeArt[] {
  if (kind === 'jar') return [
    box(0, .68, .78, .50, .35, .46, color), box(0, .96, .78, .29, .17, .27, color),
    box(0, 1.08, .78, .34, .056, .33, 0xd6b283),
  ];
  if (kind === 'roll') return [
    box(0, .76, .77, .92, .23, .48, color),
    ...[-.26, .26].map(dx => box(dx, .752, .77, .055, .25, .51, 0xd6b283)),
  ];
  return [box(0, .61, .77, .74, .42, .61, 0x98663d), box(0, .97, .77, .78, .081, .65, 0xd3a76c),
    ...[-.23, 0, .23].map(dx => box(dx, 1.02, .77, .18, .14, .22, color))];
}

export function workingMukaebs(tick: number, reduced: boolean, orchard?: OrchardWorkOrder, freight?: LanternWorkOrder,
  allocation?: CrownWorkOrder, reserve?: MarshWorkOrder, archive?: ArchiveWorkOrder, waterShare?: WaterShareWorkOrder): PropGroup[] {
  return instanceWork(tick, orchard, freight, allocation, reserve, archive, waterShare).flatMap(({ job, x, z, yaw, phase, completed }) => {
    const y = springHeightAt(x, z), boxes: CubeArt[] = [];
    const walking = phase === 'outbound' || phase === 'returning';
    const carrying = phase === 'outbound';
    const motion = reduced ? 0 : Math.sin(tick * (walking ? .18 : .087) + job.color);
    const pose = { x, y, z, yaw };
    paintCitizen(boxes, pose, job.color, 0xc99e79,
      { stride: walking ? motion * .67 : 0, wave: walking ? 0 : .12 + motion * .16, working: !walking, carrying });
    if (carrying) placeBoxes(boxes, pose, bundle(job.load, job.cargo));
    const at = job.walk[job.walk.length - 1];
    const work = phase === 'working' ? [box(at.x + .63, y, at.z + .45, .47, .32, .45, job.cargo)] : [];
    const by = springHeightAt(at.x, at.z);
    for (let i = 0; i < Math.min(completed, 3); i++) work.push(box(at.x + .73 + i * .33, by + .04, at.z + .89,
      .30, .19, .32, job.cargo));
    const figures = boxes.map(piece => ({
      ...piece, x: x + (piece.x - x) * citizenScale, y: y + (piece.y - y) * citizenScale, z: z + (piece.z - z) * citizenScale,
      w: piece.w * citizenScale, h: piece.h * citizenScale, d: piece.d * citizenScale,
    }));
    const occupant = { id: `spring-occupant-${job.name}`, x, y, z, boxes: figures };
    return work.length ? [occupant, { id: `spring-station-output-${job.name}`, x: at.x, y: by, z: at.z, boxes: work }] : [occupant];
  });
}
