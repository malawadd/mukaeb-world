import { loomLure, loomPolish, loomShiftShutter } from './loomActions';
import { loomDistance, loomLayout, loomNear, type LoomActor } from './loomLayout';
import { loomMove, type LoomHelperJob, type LoomState } from './loomState';

function loomCrewTask(state: LoomState, actor: LoomActor): LoomHelperJob | null {
  if (state.helper.job || state.phase === 'inspect') return null;
  if (loomNear(actor, loomLayout.stations.shutter)) return 'shutter';
  if (state.phase !== 'batch') return null;
  if (loomNear(actor, loomLayout.stations.diffuser)) return 'diffuser';
  if (state.shutter !== 'narrow' && state.mirrors.some(mirror => !mirror.owner && mirror.fouled)) return 'polish';
  if (state.moth.target && state.moth.target !== 'diffuser') return 'diffuser';
  if (state.shutter === 'narrow' && state.mirrors.some(mirror => !mirror.owner && mirror.fouled)) return 'shutter';
  return state.diffuserUntil <= state.tick + 60 ? 'diffuser' : null;
}

export function loomCrewPrompt(state: LoomState, actor: LoomActor) {
  const job = loomCrewTask(state, actor);
  if (job === 'polish') return 'Ask Izel to polish a mirror';
  if (job === 'diffuser') return 'Ask Izel to work the diffuser';
  if (job === 'shutter') return state.shutter === 'narrow' ? 'Ask Izel to widen the shutter' : 'Ask Izel for a narrow beam';
  return undefined;
}

export function loomCallCrew(state: LoomState, actor: LoomActor) {
  const job = loomCrewTask(state, actor);
  if (!job) return state;
  const mirror = job === 'polish' ? state.mirrors.find(value => value.fouled && !value.owner)?.id ?? null : null;
  return { ...state, helper: { ...state.helper, job, mirror }, notice: 'Izel is on the way to that station.' };
}

export function loomRunCrew(state: LoomState, solo: boolean): LoomState {
  const { helper } = state;
  if (!solo) return helper.job ? { ...state, helper: { ...helper, job: null, mirror: null } } : state;
  if (!helper.job) {
    if (loomDistance(helper, loomLayout.helper) <= .24) return state;
    return { ...state, helper: loomMove(helper, loomLayout.helper, .066) };
  }
  const mirror = helper.mirror && state.mirrors.find(value => value.id === helper.mirror && !value.owner && value.fouled);
  const target = helper.job === 'polish' ? mirror : loomLayout.stations[helper.job];
  if (target && loomDistance(helper, target) > 1.38) return { ...state, helper: loomMove(helper, target, .077) };
  const ready = { ...state, helper: { ...helper, job: null, mirror: null } };
  if (helper.job === 'shutter') return loomShiftShutter(ready, state.shutter === 'narrow' ? 'wide' : 'narrow');
  if (helper.job === 'diffuser') return loomLure(ready);
  if (mirror && state.shutter !== 'narrow') return loomPolish(ready, mirror.id);
  return { ...ready, notice: 'Izel cannot safely polish this mirror. Widen the shutter first.' };
}
