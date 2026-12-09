import type { ExpeditionSoundEvent } from './expeditionSound';
import type { LanternState } from './lanternSimulation';

export function lanternSound(world: LanternState): ExpeditionSoundEvent | null {
  const matron = world.matron;
  if (world.cleared) return { id: 'lantern-clear', cue: 'clear' };
  if (matron?.phase === 'locked') return { id: `rush-${matron.phaseStarted}`, cue: 'shell' };
  if (matron?.phase === 'opening' || matron?.phase === 'calming') return { id: `opening-${matron.phaseStarted}`, cue: 'expose' };
  if (matron?.phase === 'listening') return { id: `matron-bell-${matron.phaseStarted}`, cue: 'freightBell' };
  if (world.tick - world.rail.enteredAt < 8 && !matron) return { id: `lantern-${world.room}`, cue: 'iron' };
  if (world.rail.tram.stalled) return { id: `lantern-${world.room}-cargo-${world.rail.cargo.integrity}`, cue: 'iron' };
  if (world.rail.herdYieldUntil > world.tick) return { id: `gallery-bell-${world.rail.herdYieldUntil}`, cue: 'freightBell' };
  return null;
}
