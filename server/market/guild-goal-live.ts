import type { MarketSettlement } from '../../src/market/protocol';
import type { OperationStore } from '../integrations/store';
import { MarketError } from './book';
import { shiftUnavailable } from './guild-payroll';
import { releaseGuildFill } from './guild-fills';
import type { GoalTrade } from './guild-goal-market';
import { guildBackground, writeGuildSettlement } from './guild-operations';
import type { MarketStore } from './store';

export function runLiveGuildGoal(store: MarketStore, journal: OperationStore, owner: string, action: GoalTrade,
  execute: () => Promise<MarketSettlement>, now = Date.now) {
  if (action.type === 'list') throw new MarketError('A listing does not request a Sepolia signature.');
  const stage = action.type === 'bid' ? 'reserve' : 'delivery';
  return guildBackground(journal, `clerk-goal:${action.id}`, async () => {
    const state = store.read('testnet', (book) => {
      const op = book.operations[action.id];
      const auth = Object.values(book.guild?.clerkGoals ?? {}).find((entry) => entry.pending?.action.id === action.id);
      if (op && op.owner !== owner || !auth || auth.owner !== owner || !auth.goal) throw new MarketError('This trade is outside the clerk’s goal.');
      const shop = book.guild?.shops[auth.shopId];
      const active = shop?.status === 'active' && shop.clerkGoalId === auth.goal.id && !shop.mandate.paused && !shiftUnavailable(shop, now())
        && auth.goal.status === 'running' && auth.goal.expiresAt > now();
      return { settlement: op?.settlement, active };
    });
    if (state.settlement?.status === 'confirmed' || state.settlement?.status === 'failed') return state.settlement;
    // A saved send step means the original hash may already have reached Sepolia. That path only reconciles the original request.
    const sent = () => journal.stepState(`guild:${stage}:${action.id}`, stage);
    let message = 'The clerk stopped this order before submission.';
    if (state.active || sent()) {
      try { return await execute(); }
      catch (error) {
        if (!(error instanceof MarketError) || sent()) throw error;
        // A definite preflight refusal can be corrected without pinning the goal to an unsent order.
        message = error.message;
      }
    }
    return writeGuildSettlement(store, owner, action.id, { status: 'failed', message }, (book) => {
      const order = book.guild?.orders[action.id];
      if (action.type === 'bid' && order?.pending) order.closed = true;
      if (action.type === 'fill' && book.guild?.reservations[action.id]) releaseGuildFill(book, owner, action.id, now(), true);
    });
  });
}
