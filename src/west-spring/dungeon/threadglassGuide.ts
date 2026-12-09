import { threadglassCapacity, threadglassFinalPlate, threadglassNextPlate, threadglassPlan, type ThreadglassState } from './threadglassState';
import { threadglassAction, threadglassAttack, threadglassTool } from './threadglassWork';
import { threadglassOnKnotEye, threadglassPlateName, type ThreadglassActor, type ThreadglassGuide, type ThreadglassPlate } from './threadglassLayout';

const name = (plate: ThreadglassPlate | null) => plate ? threadglassPlateName(plate) : 'final';

export function threadglassGuide(state: ThreadglassState, actor: ThreadglassActor, partySize = 1): ThreadglassGuide {
  const { phase, trace, helper, beat } = state;
  const attack = threadglassAttack(state, actor), tool = threadglassTool(state, partySize);
  const prompt = threadglassAction(state, actor)?.label ?? null;
  const guide = (objective: string, detail: string, warning = false): ThreadglassGuide => ({ objective, detail, notice: state.notice, prompt, attack, tool, warning });
  if (phase === 'survey') return guide('Read both fabric strips to learn how the Warden follows a trail.',
    `West strip ${state.readers.west ? 'read' : 'unread'} · East strip ${state.readers.east ? 'read' : 'unread'}`);
  if (phase === 'return') return guide(state.folio.carrier ? 'Carry the folio through either arch to the south worktable.'
    : 'Lift the folio from the north pedestal.', 'All three latches are locked.');
  if (phase === 'clear') return { ...guide('Take the proved folio back to West Spring.', 'All three latches are locked and the folio is on the worktable.'), prompt: 'Return to West Spring' };
  const plan = threadglassPlan(state).map(threadglassPlateName).join(' → ');
  const stock = state.supply === 'felt' ? 'Felt holds a longer trail' : state.resin === 'ready' ? 'Seed resin ready'
    : state.resin === 'available' ? 'Seed resin at the south desk' : 'Seed resin used';
  const keeper = helper ? ` · Keeper ${helper.ready ? 'waiting at' : 'walking to'} ${helper.plate}` : '';
  const detail = `Imprint ${beat + 1}/3 · ${plan}${state.retained ? ' · First impression kept' : ''}`;
  const finalPlate = threadglassFinalPlate(state);
  const final = name(finalPlate);
  if (trace.latchHold) {
    const working = trace.latchHold.phase === 'working';
    const seconds = Math.ceil(Math.max(0, trace.latchHold.until - state.tick) / 60);
    return guide(working ? `Lock the ${final} latch with E before the knot slips.`
      : helper ? `The knot is holding the Warden. Mina can lock the ${final} latch when she arrives.`
        : `The knot is holding the Warden. Reach the ${final} latch.`, `${detail} · ${seconds}s ${working ? 'to lock' : 'to reach the latch'}${keeper}`);
  }
  if (state.activePlate) return guide(helper ? `Mina will lock the ${final} latch when she reaches it. You can lock it with E while the Warden stands there.`
    : `Lock the ${final} latch with E while the Warden stands on ${final}.`, `${detail}${keeper}`);
  if (trace.status === 'recording') {
    const seconds = Math.ceil(Math.max(0, threadglassCapacity(state.supply) - (state.tick - trace.started)) / 60);
    const pin = trace.mode === 'knot' ? trace.samples.find(sample => sample.knot) : undefined;
    const mode = trace.mode === 'line' ? 'Pause on the last plate to leave more time for the latch.'
      : !pin ? `Use E on the ${final} plate’s gold eye to tie the latch.`
        : finalPlate && threadglassOnKnotEye(pin, finalPlate) ? `Knot tied. You can walk on to the ${final} handle.`
          : 'Pause pinned. End on the last plate for more latch time.';
    return guide(`Walk ${plan}. ${mode} J releases the trail.`, `${detail} · ${seconds}s chalk left${keeper}`);
  }
  if (trace.status === 'recorded' || trace.status === 'playing') return guide(state.warden.phase === 'approach'
    ? 'The Warden is approaching the first footprint. Get to the final latch.' : `The Warden is replaying your footsteps. Watch ${name(threadglassNextPlate(state))} and get to the ${final} latch.`,
  `${detail} · ${state.prefix}/${threadglassPlan(state).length - 1} lead impressions${keeper}`);
  if (state.warden.phase === 'returning') return guide('Use the displayed footprints to plan another trail while the Warden returns.',
    `${detail} · ${stock}${keeper}`, trace.status === 'failed');
  const mode = state.mode === 'knot' ? 'Knot chalk' : 'Running chalk';
  if (trace.reusable) return guide('At the south ring, use E to replay the same footsteps or J to record a new trail.',
    `${detail} · ${mode} · ${stock}${keeper}`, true);
  return guide(`Start recording with J at the south ring. Lead the Warden through ${plan}.`, `${detail} · ${mode} · ${stock}${keeper}`, trace.status === 'failed');
}
