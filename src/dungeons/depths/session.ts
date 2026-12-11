import type { MukaebAppearance } from '../../character/appearance';
import type { BossId, GearId } from '../catalog';
import type { Controls } from '../game/controls';
import { bossMax, type GameState } from '../game/model';
import { createStage } from '../game/stage';
import { ready } from '../game/trial';
import { createGame, stepGame } from '../game/world';
import { createAmbience } from './ambience';
import { beginTrip, retry, tickTrip, type Trip } from './journey';
import { createVista } from './vista';

export type Play = { state: GameState; trip?: Trip };

export function startPlay(id: BossId, gear: GearId, arena: boolean, preview: boolean): Play {
  if (preview) return { state: createGame(id, gear, arena) };
  const trip = beginTrip(id, gear, arena);
  return { state: trip.state, trip };
}

export function checkpoint(play: Play, arena: boolean): Play {
  const { state, trip } = play;
  if (!trip) return startPlay(state.id, state.gear, arena || ready(state), true);
  const restored = retry(trip);
  return { state: restored.state, trip: restored };
}

export function openStage(host: HTMLElement, play: Play, appearance: MukaebAppearance, low: boolean, lost: () => void) {
  if (play.trip) {
    const vista = createVista(host, play.trip, appearance, low, lost);
    return { render: (run: Play, overhead: boolean) => vista.render(run.trip!, overhead), destroy: vista.destroy };
  }
  const { id, gear } = play.state;
  const stage = createStage(host, id, gear, appearance, low, lost);
  return { render: (run: Play, overhead: boolean) => stage.render(run.state, overhead), destroy: stage.destroy };
}

export function advance(play: Play, dt: number, controls: Controls, music?: ReturnType<typeof createAmbience>) {
  const { state, trip } = play;
  if (!controls.started() && !trip?.reveal) {
    state.time += dt;
    return;
  }
  const before = { time: state.time, move: state.move, pattern: state.pattern };
  const input = controls.read();
  const prevMode = state.mode;
  if (trip) {
    const prior = trip.unlocked;
    const oldRoom = trip.room;
    const remembered = trip.remembered;
    const seals = state.marks.filter(m => m.value === 1).length;
    tickTrip(trip, input, dt);
    play.state = trip.state;
    if (oldRoom !== trip.room && trip.room === 4) music?.cue('reveal');
    else if (prior !== trip.unlocked) music?.cue('gate');
    else if (remembered !== trip.remembered || state.marks.filter(m => m.value === 1).length > seals) music?.cue('seal');
    if (prevMode !== state.mode && state.mode === 'won') music?.cue('victory');
    if (prevMode !== state.mode && state.mode === 'lost') music?.cue('fall');
    const power = state.mode === 'arena' ? 1 - state.bossHp / bossMax * .4 : trip.room === 3 ? .15 : 0;
    music?.update(trip.room, power);
  } else stepGame(state, input, dt);
  controls.sounds(play.state, before);
}
