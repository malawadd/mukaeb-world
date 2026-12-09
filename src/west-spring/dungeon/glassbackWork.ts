import type { Point } from '../../free-roam/sim/types';
import { glassbackBeats, glassbackLayout as layout, glassbackMotion, glassbackNear, glassbackSide, glassbackSides,
  type GlassbackActor, type GlassbackSide, type GlassbackState } from './glassbackLayout';

export const glassbackBrace = (state: GlassbackState): Point => ({ x: state.tram.x + 2.45, z: state.tram.z + .4 });

export function glassbackBell(state: GlassbackState, actor: GlassbackActor) {
  const { bells } = glassbackBeats[state.beat];
  return glassbackSides.find(side => glassbackNear(actor, bells[side], 2.05));
}

export function glassbackPanel(actor: GlassbackActor) {
  return glassbackSides.find(side => glassbackNear(actor, layout.panels[side], 2.0));
}

export function glassbackWorkPoint(state: GlassbackState) {
  return state.lure ? glassbackBeats[state.beat].work[state.lure] : null;
}

export function glassbackCanCalm(state: GlassbackState, actor: GlassbackActor) {
  return state.beat === 2 && state.phase === 'setup' && state.lit === null && !actor.run && glassbackBell(state, actor);
}

function padTram(state: GlassbackState): GlassbackState {
  const padded = state.supply === 'ready' && state.options.orchard === 'growers';
  return { ...state, dampedUntil: state.tick + (padded ? 640 : 390), supply: padded ? 'used' : state.supply,
    notice: padded ? 'The reed pad will absorb the next shock on the freight.' : 'Freight damper secured for the next pass.' };
}

function workSetup(state: GlassbackState, actors: readonly GlassbackActor[]) {
  const action = actors.find(actor => actor.interact && glassbackPanel(actor));
  const panel = action && glassbackPanel(action);
  if (panel) {
    const lit = state.lit === panel ? null : panel;
    state = { ...state, lit, ordered: null,
      notice: lit ? `Lantern aimed toward the ${lit} bell.` : 'Both shutters closed. The side dens are quiet.' };
  }
  if (state.supply === 'available' && actors.some(actor => actor.interact && glassbackNear(actor, layout.supply))) {
    const item = state.options.orchard === 'reserve' ? 'reserve shoot' : 'reed pad';
    state = { ...state, supply: 'ready', notice: `The ${item} is ready. Use it at ${state.options.orchard === 'reserve' ? 'a den bell' : 'the freight damper'}.` };
  }
  if ((state.phase === 'setup' || state.phase === 'listening') && actors.some(actor => actor.interact && glassbackNear(actor, glassbackBrace(state), 1.85))) {
    state = padTram(state);
  }
  return state;
}

function crewWork(state: GlassbackState, actors: readonly GlassbackActor[]) {
  if (actors.length !== 1) return state.ordered ? { ...state, ordered: null } : state;
  const actor = actors[0];
  const canMove = state.phase === 'setup' || state.phase === 'listening';
  if (actor.cast && canMove) {
    const command = glassbackBell(state, actor) ?? glassbackPanel(actor) ?? state.lure ?? glassbackSide(actor.x);
    const ordered = state.ordered === command ? null : command;
    state = { ...state, ordered,
      notice: ordered ? `Roya will aim ${ordered}. Zayd will work the freight damper.` : 'Crew recalled. The shutter stays where you set it.' };
  }
  if (!state.ordered) {
    const homes: Point[] = [{ x: -2.5, z: 12.1 }, { x: 2.5, z: 12.1 }];
    return { ...state, helpers: state.helpers.map((helper, index) => glassbackMotion(helper, homes[index], .117)) };
  }
  const side = state.ordered;
  const shutter = layout.panels[side], damper = glassbackBrace(state);
  const helpers = state.helpers.map(helper => glassbackMotion(helper, helper.job === 'shutter' ? shutter : damper, .136));
  const lamp = helpers.find(helper => helper.job === 'shutter');
  const runner = helpers.find(helper => helper.job === 'runner');
  if (canMove && lamp && glassbackNear(lamp, shutter, .27) && state.lit !== side) state = { ...state, lit: side, notice: `Roya aimed the lantern ${side}.` };
  if (canMove && runner && glassbackNear(runner, damper, .35) && state.tick >= state.dampedUntil) state = padTram(state);
  return { ...state, helpers };
}

export function workGlassback(state: GlassbackState, actors: readonly GlassbackActor[]) {
  return workSetup(crewWork(state, actors), actors);
}
