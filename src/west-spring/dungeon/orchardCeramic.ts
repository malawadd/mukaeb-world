import type { Position } from '../../free-roam/sim/types';
import type { BellrootOptions } from './bellrootLayout';
import type { OrchardGraftState } from './orchardRoomsGraft';
import { orchardForks, orchardGraftStations as stations, orchardNear, type ForkId } from './orchardRoomsLayout';

export type OrchardCeramic = BellrootOptions['kiln'];

export const forkName = (id: ForkId) => id[0].toUpperCase() + id.slice(1);

export function receivingFork(dry: boolean, source: ForkId): ForkId {
  if (source !== 'crown') return 'crown';
  return dry ? 'east' : 'west';
}

export function orchardSap(bed: OrchardGraftState) {
  const span = bed.dry ? 93 : 108, age = bed.tick - bed.startedAt;
  const natural = orchardForks[(Math.floor(age / span) + Number(bed.dry)) % orchardForks.length];
  const pulseLive = age % span < span * .66 && bed.tick >= bed.reliefUntil;
  const diverted = pulseLive && bed.kiln === 'basins' && bed.fitting === natural;
  return { pulse: diverted ? receivingFork(bed.dry, natural) : natural, pulseLive, diverted };
}

export function ceramicAt(bed: OrchardGraftState, actor: Position) {
  if (!bed.kiln || bed.result) return;
  return orchardForks.find(id => (bed.fitting === id || (bed.forks[id].salted && bed.forks[id].condition === 'intact'))
    && orchardNear(actor, stations.fittings[id], 1.35));
}

export function setCeramic(bed: OrchardGraftState, id: ForkId): OrchardGraftState {
  const fitting = bed.fitting === id ? null : id;
  const name = forkName(id), destination = forkName(receivingFork(bed.dry, id));
  const notice = bed.kiln === 'basins'
    ? fitting ? `The ${name} sluice sends its surge to ${destination}. Release it here or open the other valve.`
      : `The ${name} sluice is closed. The sap follows its usual path.`
    : fitting ? `The brick collar grips ${name} during its surge. Prune while it glows amber, then bind the stem.`
      : `The ${name} collar is off. Prune once the surge moves on.`;
  const next = { ...bed, fitting, notice };
  return { ...next, ...orchardSap(next) };
}

export function ceramicOpening(bed: OrchardGraftState, id: ForkId) {
  const surge = bed.pulseLive && bed.pulse === id;
  const collar = bed.kiln === 'stoves' && bed.fitting === id;
  return { surge, collar, canPrune: collar ? surge : !surge };
}

export function ceramicPrompt(bed: OrchardGraftState, id: ForkId) {
  const name = forkName(id);
  if (bed.kiln === 'stoves') return bed.fitting === id ? `Release ${name} collar` : `Fit ${name} brick collar`;
  return bed.fitting === id ? `Close ${name} sluice` : `Divert ${name} sap to ${forkName(receivingFork(bed.dry, id))}`;
}

export function ceramicReadout(bed: OrchardGraftState, nearby?: ForkId) {
  if (!bed.kiln || bed.result) return;
  if (bed.kiln === 'basins') {
    if (nearby && nearby !== bed.fitting) {
      return `Ashglass glaze · ${forkName(nearby)} → ${forkName(receivingFork(bed.dry, nearby))}. Divert here to open this fork and send its surge to the other fork.`;
    }
    if (bed.fitting) return `Glazed sluice · ${forkName(bed.fitting)} → ${forkName(receivingFork(bed.dry, bed.fitting))}${bed.diverted ? ' · Sap flowing' : ''}. Close at its valve or divert from the other fork.`;
    return 'Ashglass glaze · Blue valves redirect sap between the salted forks. Check the route before opening one.';
  }
  if (nearby && nearby !== bed.fitting) return `Ashglass brick · The ${forkName(nearby)} collar braces the fork during its surge. Release it to use Luma in the quiet interval.`;
  if (bed.fitting) return `Brick collar · ${forkName(bed.fitting)} ${ceramicOpening(bed, bed.fitting).surge ? 'open now' : 'opens on its surge'}. Release it at the amber valve or move it to the other fork.`;
  return 'Ashglass brick · Amber valves fit a collar that grips the fork during its surge. Prune while it glows, then bind.';
}
