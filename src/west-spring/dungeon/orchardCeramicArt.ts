import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beamAt, chevron, inlay, orchardGroup, orchardPigments as p } from './orchardArtKit';
import { ceramicAt, ceramicOpening, receivingFork } from './orchardCeramic';
import type { OrchardGraftState } from './orchardRoomsGraft';
import { orchardForks, orchardGraftStations as stations, type ForkId } from './orchardRoomsLayout';

const level = () => 0;

function fittingArt(bed: OrchardGraftState, id: ForkId) {
  const at = stations.fittings[id], { x, z } = at;
  const glaze = bed.kiln === 'basins', set = bed.fitting === id && !bed.result;
  const ready = set && (glaze ? bed.diverted : ceramicOpening(bed, id).surge);
  const usable = !bed.result && (set || bed.forks[id].condition === 'intact');
  const shell = glaze ? 0x72afa8 : 0xb56448;
  const lamp = ready ? (glaze ? p.cold : p.warning) : set ? (glaze ? p.stream : p.danger) : shell;
  const valve = [craft(x, .015, z, .91, .21, .79, p.basalt, 'stone', 'dressed'),
    craft(x, .22, z, .56, .43, .49, shell, 'tile', 'dressed'),
    craft(x, .64, z, .63, .13, .17, p.chalk, 'tile', 'dressed'),
    craft(x, .78, z, .23, .17, .23, lamp, ready ? 'lamp' : 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    valve.push(craft(x + side * .33, .18, z, .16, .30, .41, glaze ? p.teal : p.brass, 'tile', 'dressed'));
  }
  return [orchardGroup(`fitting-${id}`, at, valve, .54),
    ...(usable ? [orchardGroup(`fitting-ring-${id}`, at, inlay(at, level, lamp, .73, 10), .05, true)] : [])];
}

function fittingTrace(bed: OrchardGraftState, id: ForkId, preview: boolean): PropGroup {
  const at = stations.fittings[id], glaze = bed.kiln === 'basins';
  const destination = glaze ? stations.forks[receivingFork(bed.dry, id)].stem : stations.forks[id].shoot;
  const ready = !preview && (glaze ? bed.diverted : ceramicOpening(bed, id).surge);
  const idleTone = glaze ? 0x507e85 : 0xa9674c;
  const tone = ready ? glaze ? p.cold : p.warning : idleTone;
  const bend = { x: at.x * .43 + destination.x * .57, z: glaze ? 1.25 : (at.z + destination.z) / 2 };
  const direction = Math.atan2(destination.x - bend.x, destination.z - bend.z);
  const arrow = { x: destination.x - Math.sin(direction) * 1.21, z: destination.z - Math.cos(direction) * 1.21 };
  const finish = ready ? 'lamp' : 'tile';
  return orchardGroup(`fitting-${preview ? 'preview' : 'active'}`, bend, [
    beamAt(at, bend, level, .11, tone, finish, .069), beamAt(bend, arrow, level, .11, tone, finish, .069),
    ...chevron(arrow, direction, level, tone, .72), ...inlay(destination, level, tone, .88, 10),
  ], .06, true);
}

function brickJaws(bed: OrchardGraftState, id: ForkId) {
  const at = stations.forks[id].shoot, { x, z } = at;
  const grips = ceramicOpening(bed, id).surge;
  const separation = grips ? .22 : .41, tint = grips ? p.warning : p.brass;
  const jaws = [-1, 1].flatMap(side => [
    craft(x + side * separation, .15, z, .18, .62, .21, 0xb56448, 'tile', 'dressed'),
    craft(x + side * (separation - .065), .65, z, .24, .13, .22, tint, grips ? 'lamp' : 'tile', 'dressed'),
  ]);
  return orchardGroup(`brick-jaws-${id}`, at, jaws, .45);
}

export function ceramicEffects(bed: OrchardGraftState, actor: Position): PropGroup[] {
  if (!bed.kiln) return [];
  const preview = ceramicAt(bed, actor);
  const groups = orchardForks.filter(id => bed.forks[id].salted).flatMap(id => fittingArt(bed, id));
  if (bed.fitting && !bed.result) {
    groups.push(fittingTrace(bed, bed.fitting, false));
    if (bed.kiln === 'stoves') groups.push(brickJaws(bed, bed.fitting));
  }
  if (preview && preview !== bed.fitting) groups.push(fittingTrace(bed, preview, true));
  return groups;
}
