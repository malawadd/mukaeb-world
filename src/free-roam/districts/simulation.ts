import { groundHeight } from '../sim/terrain';
import type { Position, Prompt, RoamSnapshot } from '../sim/types';
import { crewPose } from './crew';
import { districtDesign, districtDesigns } from './designs';
import { readLine, type DistrictDesign, type DistrictId, type DistrictPreview, type DistrictRun, type DistrictStation, type DistrictVisit } from './model';

function activeDesigns(visit: DistrictVisit) {
  return visit.scenario.id === 'joined' ? districtDesigns : [districtDesign(visit.scenario.id)];
}

export function newDistrictVisit(scenario: DistrictPreview): DistrictVisit {
  const focus = scenario.id === 'joined' ? 'court' : scenario.id;
  const visit: DistrictVisit = { scenario, focus, opened: null, discovery: null, finds: [], steps: 0, runs: {} };
  for (const design of activeDesigns(visit)) {
    visit.runs[design.id] = { variant: scenario.variant, changed: scenario.changed, startedTick: 0,
      stage: design.variants[scenario.variant].stages[0].id, facts: {}, notice: '', attempts: 0, completed: false };
  }
  return visit;
}

export function districtStation(design: DistrictDesign, id: string): DistrictStation {
  const station = design.stations.find((item) => item.id === id);
  if (!station) throw new Error(`Missing station ${id} in ${design.id}`);
  return station;
}

export function stationPosition(station: DistrictStation): Position {
  return { x: station.x, z: station.z, y: station.y ?? (station.zone === 'cistern' ? 0 : groundHeight(station.x, station.z)) };
}

export function workAt(visit: DistrictVisit, id = visit.focus) {
  const design = districtDesign(id), run = visit.runs[id];
  if (!run || run.completed) return undefined;
  const stages = design.variants[run.variant].stages;
  const stageIndex = stages.findIndex((item) => item.id === run.stage);
  if (stageIndex < 0) return undefined;
  const stage = stages[stageIndex];
  return { design, run, stage, station: districtStation(design, readLine(stage.station, run)), next: stages[stageIndex + 1]?.id };
}

export function districtBlocked(world: RoamSnapshot, point: Position, radius: number) {
  const id = world.district?.scenario.id;
  if (!id || id === 'joined' || world.zone !== 'basin') return false;
  const { west, east, north, south } = districtDesign(id).bounds;
  return point.x - radius < west || point.x + radius > east || point.z - radius < north || point.z + radius > south;
}

export function districtRecovery(world: RoamSnapshot, safe: Position) {
  const id = world.district?.scenario.id;
  if (!id || id === 'joined' || !districtBlocked(world, safe, .37)) return safe;
  const { start } = districtDesign(id);
  return { x: start.x, z: start.z, y: start.y ?? groundHeight(start.x, start.z) };
}

export function reachStation(world: RoamSnapshot, station: DistrictStation) {
  const { player } = world, at = stationPosition(station);
  const rider = player.ride === 'driver', pose = rider ? world.vehicles.cart : player;
  return world.zone === (station.zone ?? 'basin') && player.ride === (station.ride ?? 'foot')
    && (!rider || Math.abs(pose.speed) < 1.25) && Math.abs(at.y - pose.y) <= .84
    && (at.x - pose.x) ** 2 + (at.z - pose.z) ** 2 <= (station.near ?? 2.6) ** 2;
}

function stageUnlocked(world: RoamSnapshot, work: NonNullable<ReturnType<typeof workAt>>) {
  return work.stage.requires !== 'cistern-barrier' || world.breakables.some(({ id, broken }) => id === 'crumbly-gate' && broken);
}

export function districtPrompt(world: RoamSnapshot, incidental = false): Prompt | null {
  const visit = world.district;
  if (!visit) return null;
  if (visit.opened || visit.discovery) return { kind: 'district', id: 'close', label: 'Close work station' };
  if (!incidental) {
    for (const design of activeDesigns(visit)) {
      const work = workAt(visit, design.id);
      if (work && reachStation(world, work.station)) return { kind: 'district', id: design.id, label: work.station.label };
    }
    return null;
  }
  for (const design of activeDesigns(visit)) {
    for (const lead of design.discoveries ?? []) {
      if (visit.finds.includes(lead.id) || !reachStation(world, districtStation(design, lead.station))) continue;
      return { kind: 'district', id: lead.id, label: lead.label };
    }
  }
  if (world.player.ride !== 'foot') return null;
  for (const design of activeDesigns(visit)) {
    for (const crew of design.crew ?? []) {
      const at = crewPose(design, crew, world.tick, world.life.day.progress), from = world.player;
      if (at.zone !== world.zone || Math.abs(at.y - from.y) > .8 || Math.hypot(at.x - from.x, at.z - from.z) > 2) continue;
      return { kind: 'district', id: `crew/${crew.id}`, label: `Talk to ${crew.name.split(' · ')[0]}` };
    }
  }
  return null;
}

export function openDistrict(world: RoamSnapshot, id: string | undefined): RoamSnapshot {
  const visit = world.district;
  if (!visit || !id) return world;
  if (id === 'close') return { ...world, district: { ...visit, discovery: null, opened: null } };
  for (const design of activeDesigns(visit)) {
    const crew = id.startsWith('crew/') ? design.crew?.find((entry) => entry.id === id.slice(5)) : undefined;
    if (crew) {
      const at = crewPose(design, crew, world.tick, world.life.day.progress), from = world.player;
      if (from.ride !== 'foot' || at.zone !== world.zone || Math.abs(at.y - from.y) > .8
        || Math.hypot(at.x - from.x, at.z - from.z) > 2) return world;
      const work = workAt(visit, design.id);
      return { ...world, district: { ...visit, focus: design.id }, dialogue: {
        speaker: crew.name, npcId: crew.id, startedTick: world.tick,
        text: work ? readLine(work.stage.goal, work.run) : (visit.runs[design.id]?.notice || design.contribution),
      } };
    }
    const lead = design.discoveries?.find((entry) => entry.id === id);
    if (lead && !visit.finds.includes(lead.id) && reachStation(world, districtStation(design, lead.station))) {
      return { ...world, district: { ...visit, focus: design.id, discovery: lead, finds: [...visit.finds, lead.id] } };
    }
    if (design.id !== id) continue;
    const work = workAt(visit, design.id);
    if (!work || !reachStation(world, work.station)) return world;
    if (!stageUnlocked(world, work)) return { ...world, notice: 'Clear the crumbling barrier before working here.' };
    if (world.player.ride === 'driver') {
      world = { ...world, player: { ...world.player, speed: 0 },
        vehicles: { ...world.vehicles, cart: { ...world.vehicles.cart, speed: 0 } } };
    }
    return { ...world, notice: null, district: { ...visit, opened: work.stage.id, focus: design.id },
      player: { ...world.player, speed: 0, gait: 'idle' } };
  }
  return world;
}

export function chooseDistrict(world: RoamSnapshot, choice: string) {
  const visit = world.district;
  if (!visit) return world;
  if (choice === 'close') return openDistrict(world, 'close');
  const work = workAt(visit);
  if (!work || work.stage.id !== visit.opened || !reachStation(world, work.station) || !stageUnlocked(world, work)) return world;
  const action = work.stage.choices.find((option) => option.id === choice);
  if (!action) return world;
  const result = action.outcome(work.run);
  const next = result.next ?? work.next ?? work.run.stage;
  const run: DistrictRun = { ...work.run, stage: next, notice: result.message,
    facts: { ...work.run.facts, ...result.facts }, attempts: work.run.attempts + Number(!!result.mistake),
    completed: !!result.finish, startedTick: work.run.startedTick || world.tick,
    ...(result.finish && { finishedTick: world.tick }) };
  return { ...world, district: { ...visit, opened: next === work.run.stage && !result.finish ? next : null,
    runs: { ...visit.runs, [work.design.id]: run }, steps: visit.steps + 1 } };
}

export function districtSceneDesigns(world: RoamSnapshot) {
  return world.district ? activeDesigns(world.district) : [];
}

export function replacesDistrictResident(world: RoamSnapshot, fullName: string) {
  if (!world.district) return false;
  const name = fullName.split(' · ')[0];
  return activeDesigns(world.district).some(({ crew }) => crew?.some((entry) => entry.name.split(' · ')[0] === name));
}

export function districtRun(world: RoamSnapshot, id: DistrictId) {
  return world.district?.runs[id];
}
