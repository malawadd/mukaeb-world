import { glassbackBeats, glassbackLayout as layout, glassbackNear, glassbackSide, type GlassbackActor, type GlassbackState } from './glassbackLayout';
import { glassbackBell, glassbackBrace, glassbackPanel, glassbackWorkPoint } from './glassbackWork';

function interaction(state: GlassbackState, actor: GlassbackActor) {
  if (state.phase === 'clear') return 'Return to West Spring';
  if (state.phase === 'recover') return glassbackNear(actor, layout.recovery, 2.2) ? 'Crank the tram upright' : null;
  const point = glassbackWorkPoint(state);
  if (state.phase === 'opening' && state.beat !== 1 && point && glassbackNear(actor, point, 2.1)) {
    return state.beat === 0 ? 'Release freight clamp' : 'Release den-side rail latch';
  }
  const panel = glassbackPanel(actor);
  if (panel) return state.lit === panel ? 'Close both lantern shutters' : `Aim lantern ${panel}`;
  if (state.supply === 'available' && glassbackNear(actor, layout.supply)) return state.options.orchard === 'reserve' ? 'Take reserve shoot' : 'Take reed pad';
  if ((state.phase === 'setup' || state.phase === 'listening') && glassbackNear(actor, glassbackBrace(state), 1.85)) return 'Set freight damper';
  if (state.beat === 2 && state.phase === 'setup' && glassbackBell(state, actor) && !state.lit) {
    return state.supply === 'ready' && state.options.orchard === 'reserve' ? 'Lay reserve shoot' : 'Quietly lead to den';
  }
  return null;
}

function objective(state: GlassbackState) {
  switch (state.phase) {
    case 'setup': return state.beat === 0 ? 'Light a side and ring its bell with J. Brace the freight damper to hold the center clamp open longer.'
      : state.beat === 1 ? 'Light and ring one of the next bells farther down the rails. It draws the Matron through the brittle crust.'
        : state.lit ? `Close the lit ${state.lit} shutter for a quiet lead, or ring the matching den bell to herd the Matron.`
          : 'Walk to either den bell and use E to guide the Matron quietly.';
    case 'listening': return state.lit === state.lure ? 'The side lane is forming. Get to open ground before the charge.'
      : `Point the lantern ${state.lure}. An unlit echo draws the charge into the freight.`;
    case 'locked': return 'The lane has locked. Step sideways out of its marks.';
    case 'charge': return 'Stay outside the marked lane until the Matron stops.';
    case 'opening': return state.beat === 0 ? 'Follow the cyan arrows to the center clamp and release it with E.'
      : state.beat === 1 ? `Pry the lit splinter from the ${state.lure} crust with J.` : 'The den is quiet. Follow the cyan arrows to the latch on the center track and use E.';
    case 'calming': return 'Give the Matron room to settle into the side den.';
    case 'recover': return 'Use the marked recovery crank behind the entrance shield.';
    case 'clear': return 'The freight line is open. Take the result back to the Spring.';
  }
}

export function glassbackGuide(state: GlassbackState, actor: GlassbackActor) {
  const bell = glassbackBell(state, actor), point = glassbackWorkPoint(state);
  const attack = state.phase === 'setup' && bell ? `Ring ${bell} bell`
    : state.phase === 'opening' && state.beat === 1 && point && glassbackNear(actor, point, 2.1) ? 'Pry bright splinter' : undefined;
  const side = bell ?? glassbackPanel(actor) ?? state.lure ?? glassbackSide(actor.x);
  const canAssign = state.phase === 'setup' || state.phase === 'listening';
  const tool = canAssign ? state.ordered === side ? 'Recall crew' : `Aim crew ${side}` : undefined;
  const seconds = state.phase === 'opening' && state.until > 0 ? ` · ${Math.ceil((state.until - state.tick) / 60)}s opening` : '';
  const lamp = canAssign && state.ordered && state.ordered !== state.lit ? `Roya walking ${state.ordered}`
    : state.lit ? `${state.lit} shutter open` : 'lanterns dark';
  const damper = state.beat === 0 && canAssign && state.dampedUntil > state.tick ? ' · Damper braced' : '';
  return { objective: objective(state), detail: `${glassbackBeats[state.beat].title} · ${state.cleared}/3 rail sections · ${Math.round(state.tram.integrity)}% freight · ${lamp}${damper}${seconds}`,
    prompt: interaction(state, actor), attack, tool, notice: state.notice, warning: state.phase === 'locked' || state.phase === 'charge' };
}
