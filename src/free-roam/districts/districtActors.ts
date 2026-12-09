import { paintCitizen } from '../renderers/lifeArt';
import { box, placeBoxes, type CubeArt } from '../renderers/cubeArt';
import { colors as c, craft, type PropGroup } from '../renderers/storybookKit';
import { paintWindframe } from '../renderers/vehicleArt';
import { westSpringProduce } from '../renderers/westSpringFlow';
import type { RoamFrame } from '../sceneTypes';
import type { RoamSnapshot } from '../sim/types';
import { crewPose } from './crew';
import { dispatchPose } from './dispatch';
import { workPin } from './districtArt';
import { marketDistrictOutput } from './design/marketDistrictArt';
import { waterDistrictFlow } from './design/waterDistrictArt';
import type { DistrictDesign, DistrictRun } from './model';
import { districtSceneDesigns, districtStation, stationPosition, workAt } from './simulation';

type Visible = (x: number, z: number, radius?: number, y?: number) => boolean;
const tones = [0x397d74, 0x995440, 0x697f4a];

function paintWorkBundle(pieces: CubeArt[], at: { x: number; y: number; z: number; yaw: number }, color: number) {
  placeBoxes(pieces, at, [box(0, .80, .64, .58, .36, .39, color),
    box(0, .79, .84, .61, .068, .025, c.pale), box(.095, .81, .84, .058, .38, .029, c.pale)]);
}

function consequence(design: DistrictDesign, run: DistrictRun, zone: RoamSnapshot['zone']): readonly PropGroup[] {
  const flow = waterDistrictFlow(design.id, zone, run.facts.flow);
  if (zone !== 'basin') return flow;
  if (design.id === 'spring' && run.completed) return [...flow, westSpringProduce(run.facts.grade, run.facts.units)];
  const output = marketDistrictOutput(design, run, zone);
  if (output.length) return output;
  const signal = design.id === 'northwatch' ? (run.facts.signal === 'lee' ? 'detour' : 'watch') : design.id === 'ridge' ? 'summit' : null;
  if (run.completed && signal) {
    const at = stationPosition(districtStation(design, signal));
    return [{ id: `district-${design.id}-signal`, ...at, boxes: [
      craft(at.x, at.y + 2.07, at.z - 1.35, .52, .52, .48, run.facts.advisory === 'sheltered' ? 0xb3e4d9 : c.lamp, 'lamp', 'dressed'),
    ] }];
  }
  return flow;
}

export function collectDistrictActors(world: RoamSnapshot, frame: RoamFrame, within: Visible) {
  const groups: PropGroup[] = [];
  const visit = world.district;
  let actors = 0;
  if (!visit) return { groups, actors };
  for (const design of districtSceneDesigns(world)) {
    const run = visit.runs[design.id];
    if (!run) continue;
    for (const [index, crew] of (design.crew ?? []).entries()) {
      const at = crewPose(design, crew, world.tick, world.life.day.progress);
      if (at.zone !== world.zone || !within(at.x, at.z, 2, at.y)) continue;
      const pieces: PropGroup['boxes'][number][] = [];
      const conversation = world.dialogue?.npcId === crew.id;
      const yaw = conversation ? Math.atan2(world.player.x - at.x, world.player.z - at.z) : at.yaw;
      const pulse = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 5.9 + index * 1.8);
      const working = at.working && !conversation;
      const carrying = at.walking && !conversation && design.id !== 'ridge' && design.id !== 'northwatch';
      paintCitizen(pieces, { ...at, yaw }, tones[index % tones.length], 0xc79c79, {
        stride: at.walking && !conversation ? pulse * .57 : 0,
        working, wave: working ? .11 + pulse * .12 : 0, carrying,
      });
      if (carrying) paintWorkBundle(pieces, { ...at, yaw }, design.id === 'flats' ? c.linen : c.oldTimber);
      groups.push({ id: crew.id, ...at, boxes: pieces }); actors++;
    }
    const displayed = design.id === 'flats' && frame.districtCargoTransferred
      ? { ...run, facts: { ...run.facts, crateTransferred: 1 } } : run;
    for (const group of consequence(design, displayed, world.zone)) if (within(group.x, group.z, 8, group.y)) groups.push(group);
    const courier = world.zone === 'basin' ? dispatchPose(design.id, run, world.tick) : undefined;
    if (courier && within(courier.x, courier.z, 3, courier.y)) {
      const boxes: PropGroup['boxes'][number][] = [];
      const stride = frame.reducedMotion || courier.air || !courier.speed ? 0 : Math.sin(world.tick * .15) * .65;
      paintCitizen(boxes, courier, 0xae783d, 0xb98978, { stride, wave: 0, carrying: !courier.arrived });
      if (!courier.arrived) paintWorkBundle(boxes, courier, c.glaze);
      if (courier.air) paintWindframe(boxes, courier, frame.elapsed, frame.reducedMotion);
      groups.push({ id: `${design.id}-courier`, ...courier, boxes });
      actors++;
    }
  }
  const work = frame.districtPin ? workAt(visit) : undefined;
  if (work && (work.station.zone ?? 'basin') === world.zone) {
    const at = stationPosition(work.station);
    if (within(at.x, at.z, 2.6, at.y)) groups.push({
      id: 'district-work-pin', ...at, boxes: workPin(at.x, at.y, at.z, frame.reducedMotion ? 0 : frame.elapsed),
    });
  }
  return { groups, actors };
}
