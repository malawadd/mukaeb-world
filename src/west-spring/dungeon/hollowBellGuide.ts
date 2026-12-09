import { hollowBedDim, hollowEastHush, hollowHushChange, hollowShade } from './hollowBellAnimal';
import type { HollowBellState } from './hollowBellState';
import { hollowBellAt, hollowHelpSide, hollowOperation, hollowStockName } from './hollowBellWork';
import { hollowLayout as at, hollowOther, hollowSideName, type HollowActor, type HollowGuide, type HollowSide } from './hollowLayout';

const call = (side: HollowSide) => `Send tender to ${side} glass`;
const seconds = (ticks: number) => Math.ceil(ticks / 60);

export function hollowBellGuide(state: HollowBellState, actor: HollowActor, partySize = 1): HollowGuide {
  const { stock, phase, pair, kite } = state;
  const prompt = hollowOperation(state, actor)?.label ?? null;
  const helper = partySize === 1 ? hollowHelpSide(state, actor) : undefined;
  const bell = hollowBellAt(state, actor);
  const guide = (objective: string, detail: string, warning = false): HollowGuide => ({ objective, detail, prompt, warning,
    notice: state.notice, tool: helper ? call(helper) : undefined });
  if (phase === 'clear') return { ...guide('Take the paired-bed proof back to the receiving crew.', 'The matured lot reached the desk.'), prompt: 'Return to West Spring' };
  if (phase === 'survey') return guide('Listen at both side resonators.',
    `West echo ${state.samples.west ? 'low · walk under cover' : 'unread'} · East echo ${state.samples.east ? 'sharp · shade or wait for hush' : 'unread'}`);
  if (phase === 'carry') {
    const hush = seconds(hollowHushChange(state.tick));
    const east = hollowShade(state, 'east') ? `East shaded ${seconds(state.shutters.east.dimUntil - state.tick)}s`
      : hollowEastHush(state.tick) ? `East hush ${hush}s` : `East hush in ${hush}s`;
    const wrap = stock.wrap === 'fitted' ? ' · Reed wrap fitted' : '';
    const detail = `West covered at a walk · ${east} · ${state.drops} stock drops${wrap}`
      + (state.helper ? ` · Tender walking ${state.helper.side}` : '');
    if (stock.kind === 'rack') return guide(`Take the ${hollowStockName(state)} from the south rack.`, detail);
    if (stock.kind === 'catch') return guide('Recover the stock at the catch stand. Walk it south before trying the gate again.', detail, true);
    if (state.crossing?.dangerous) return guide('The Kite turned toward the stock. Back under cover, shade the gate, or let a bell draw it away.',
      `${hollowSideName(state.crossing.side)} gate · Kite ${kite.phase === 'chase' ? 'swooping' : 'listening'} · Stock still aboard`, true);
    if (!state.crossing && stock.z <= at.wall.z) return guide('Bring the stock back to the south side before starting the next crossing.', detail);
    const line = state.tick < state.distractedUntil ? 'Kite watching the bell · Carry through while it listens. ' : '';
    return guide(`${line}Walk the stock through the covered west gate or shade the open east gate.`, detail + (bell ? ` · J rings ${bell} bell` : ''));
  }
  if (phase === 'return') return guide(stock.kind === 'proof' ? 'Carry the matured lot back through either gate to the south desk.'
    : 'Collect the matured lot at the seeded bed.', 'Both flower beds pollinated in one pass.');
  if (!pair) return guide(stock.kind === 'catch' ? 'Recover the stock at the north catch stand.'
    : 'Set the stock in either northern bed cradle.', 'The first bed determines which bell to use and where the Kite starts its pass.');
  const other = hollowOther(pair);
  const gloom = (side: HollowSide) => hollowShade(state, side) ? `shaded ${seconds(state.shutters[side].dimUntil - state.tick)}s`
    : hollowBedDim(state, side) ? 'filtered' : 'bright';
  const detail = `${hollowSideName(pair)} → ${hollowSideName(other)} · ${hollowSideName(pair)} glass ${gloom(pair)} · ${hollowSideName(other)} glass ${gloom(other)} · ${state.visits}/2 visits`
    + (state.supply === 'growers' ? ' · Clean tray filters receiving glass' : '') + (state.helper ? ` · Tender walking ${state.helper.side}` : '');
  if (kite.phase === 'returning' || kite.phase === 'chase') return guide('Let the Kite return to its roost. You can shade a shutter while it settles.', detail, kite.phase === 'chase');
  if (kite.phase !== 'roost') return guide('Hold the shade and walk clear as the Kite moves between flowers.', detail);
  const warned = !hollowBedDim(state, pair) || !hollowBedDim(state, other);
  return guide(warned ? `Shade the bright glass, then ring J at the ${pair} bell.`
    : `Ring J at the ${pair} bell to lead one pass to both beds.`, detail, warned);
}
