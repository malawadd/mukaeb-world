import { guildCallCycle, guildWorkSpriteRow } from '../character/animations/guildWork';
import { insideCutaway, type LabFrame, type PlazaArt, type PlazaStation, type PlazaWorld } from './labRender';

export function workingClerk(station: PlazaStation, state: PlazaWorld) {
  return state.open === station.id ? undefined : station.guildCostume;
}

export function reportGuildWork(host: HTMLElement, art: PlazaArt, state: PlazaWorld, frame: LabFrame) {
  const inHall = insideCutaway(art.guildWorkArea, state.player);
  let call: number | null = null;
  for (const station of art.stations) {
    const role = station.guildCostume;
    if (!role) continue;
    const attribute = `data-work-${role}`;
    if (!inHall) {
      host.removeAttribute(attribute);
      continue;
    }
    const stage = workingClerk(station, state) ? `work-${guildWorkSpriteRow(role, frame.elapsed, frame.reducedMotion)}` : 'talk';
    if (host.getAttribute(attribute) !== stage) host.setAttribute(attribute, stage);
    if (role === 'crier' && !state.open && Math.hypot(station.x - state.player.x, station.z - state.player.z) < 6.6) {
      call = guildCallCycle(frame.elapsed);
    }
  }
  return call;
}
