import { advanceCommonDrawCheckpoint } from './commonDrawCheckpoint';
import { commonDrawChannels as channels, commonDrawDistance, commonDrawLayout as at, commonDrawQuota as quota,
  type CommonDrawChannel, type CommonDrawOutlet, type CommonDrawWaterPhase } from './commonDrawLayout';
import { commonDrawRam, rechargeCommonDraw, type CommonDrawPulse, type CommonDrawState } from './commonDrawState';

export const commonDrawFlowStep = 5.4 / 60;
const sources = { prime: 'primeApproach', shares: 'shareApproach', weir: 'weirApproach' } as const;
const start = (channel: CommonDrawChannel, volume: number): CommonDrawPulse => ({ ...channels[channel][0], channel, volume, distance: 0 });

export function releaseCommonDraw(state: CommonDrawState, room: CommonDrawWaterPhase): CommonDrawState {
  if (state.pulse || !state.reservoir) return state;
  return { ...state, reservoir: 0, pulse: start(sources[room], state.reservoir), lastSpill: 0, warning: false,
    notice: `${state.reservoir} measures released. Valve positions take effect when the pulse reaches each junction.` };
}

const isShunted = (ram: CommonDrawState['ram']) => Math.abs(ram.x - at.ramCrossing.x) < 3.2 && ram.tell !== 'clear';

export function commonDrawRamForecast(state: CommonDrawState) {
  const elapsed = (['weirApproach', 'ramApproach'] as const).reduce((sum, key) => {
    const [from, to] = channels[key];
    return sum + Math.ceil(commonDrawDistance(from, to) / commonDrawFlowStep);
  }, 0);
  return isShunted(commonDrawRam(state.supply, state.tick + elapsed));
}

function continueTo(state: CommonDrawState, channel: CommonDrawChannel, volume: number, loss = 0, notice = state.notice) {
  return { ...state, pulse: start(channel, volume - loss), sump: state.sump + loss, lastSpill: state.lastSpill + loss, notice };
}

function spill(state: CommonDrawState, volume: number, notice: string): CommonDrawState {
  return { ...state, pulse: null, sump: state.sump + volume, lastSpill: state.lastSpill + volume,
    faults: state.faults + 1, notice: `${notice} Wind the charge drum to reclaim the sump.`, warning: true };
}

function accept(state: CommonDrawState, outlet: CommonDrawOutlet, volume: number): CommonDrawState {
  if (outlet === 'beds' && !state.delivered.trough) return spill(state, volume, 'The charter interlock diverted the growers’ share to the sump. Fill the public trough first.');
  if (state.delivered[outlet]) return spill(state, volume, 'That share is already booked. The overflow went to the sump.');
  if (volume < quota[outlet]) return spill(state, volume, `Only ${volume} reached the proof cup. It needs ${quota[outlet]} to release the ledger.`);
  const delivered = { ...state.delivered, [outlet]: volume };
  const phase = outlet === 'cistern' || outlet === 'trough' ? 'shares' : outlet === 'beds' ? 'weir' : 'return';
  const checkpoint = advanceCommonDrawCheckpoint(state.checkpoint, { phase, delivered });
  const notice = outlet === 'cistern' ? `${volume} measures primed the cistern after one settled in the sump. Walk north through the center gate.`
    : outlet === 'trough' ? `${volume} measures booked for the public trough. Wind the middle drum again and send the next portion to the growers’ beds.`
      : outlet === 'beds' ? `${volume} measures booked for the growers. The northern weir is open through the center gate.`
        : `${volume} measures lifted the proof cup. Pick up the ledger beside the basin and walk it back to the south desk.`;
  const received: CommonDrawState = { ...state, delivered, phase, checkpoint, pulse: null, notice, warning: false,
    helper: phase === state.phase ? state.helper : null,
    ledger: phase === 'return' ? { ...state.ledger, kind: 'ready' } : state.ledger };
  if (outlet === 'cistern') return rechargeCommonDraw(received, 'shares');
  if (outlet === 'beds') return rechargeCommonDraw(received, 'weir');
  return received;
}

function reachEnd(state: CommonDrawState, pulse: CommonDrawPulse): CommonDrawState {
  const { channel, volume } = pulse;
  switch (channel) {
    case 'primeApproach': return continueTo(state, state.valves.prime, volume, 1, 'The settling box returned one measure to the sump. Five are still moving.');
    case 'shareApproach': return continueTo(state, state.valves.first, volume);
    case 'link': return continueTo(state, state.valves.second, volume);
    case 'weirApproach': return continueTo(state, state.valves.head === 'ram' ? 'ramApproach' : 'ledgeApproach', volume);
    case 'ramApproach': {
      if (!isShunted(state.ram)) return continueTo(state, 'ramExit', volume, 0, 'The raised throat let all ten measures through.');
      const loss = state.supply === 'public' ? 2 : 4;
      return continueTo(state, 'ramExit', volume, loss, `The Ram shunted ${loss} measures to the sump. ${volume - loss} are still moving.`);
    }
    case 'ledgeApproach': return continueTo(state, 'ledgeTraverse', volume);
    case 'ledgeTraverse': return continueTo(state, 'ledgeExit', volume, 2, 'The upper ledge bypassed the Ram and returned two measures to the sump.');
    case 'ramExit': case 'ledgeExit': return continueTo(state, state.valves.tail, volume);
    case 'runoff': return spill(state, volume, 'That first charge ran back through the runoff. Aim the brass splitter toward the cistern.');
    case 'spill': return spill(state, volume, 'The second junction sent the share into the spill basin. Aim it toward the beds.');
    case 'tailrace': return spill(state, volume, 'The tail gate sent that charge down the tailrace. Open the proof cup at the tail.');
    case 'cistern': case 'trough': case 'beds': case 'proof': return accept(state, channel, volume);
  }
}

export function advanceCommonDrawPulse(state: CommonDrawState): CommonDrawState {
  const pulse = state.pulse;
  if (!pulse) return state;
  const [from, to] = channels[pulse.channel];
  const length = commonDrawDistance(from, to);
  const distance = pulse.distance + commonDrawFlowStep;
  if (distance >= length) return reachEnd(state, pulse);
  const weight = distance / length;
  return { ...state, pulse: { ...pulse, distance, x: from.x + (to.x - from.x) * weight, z: from.z + (to.z - from.z) * weight } };
}
