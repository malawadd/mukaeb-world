import { marketDefinition, type MarketSnapshot, type MarketStation } from './protocol';

type Objective = { title: string; detail: string; station: MarketStation | null; complete?: boolean };

export function marketObjective(state: MarketSnapshot | null): Objective {
  if (state?.delivered) {
    return { title: 'Caravan cleared', detail: 'The east road is open.', station: null, complete: true };
  }
  if (state?.bag['storm-filter']) {
    return { title: 'Deliver the filter', detail: 'Freight rack', station: 'rack' };
  }
  if (state?.stock['storm-filter']) {
    const glass = Number(state.balances.GLASS);
    if (Number.isFinite(glass) && glass < marketDefinition.goods['storm-filter'].price) {
      return { title: 'Exchange Marks for Seals', detail: 'Town bank', station: 'bank' };
    }
    return { title: 'Buy a storm filter', detail: 'Glasswind outfitter', station: 'glasswind' };
  }
  return { title: 'Find a storm filter', detail: 'Glasswind outfitter', station: 'glasswind' };
}
