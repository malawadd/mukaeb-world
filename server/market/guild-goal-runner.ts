import { randomUUID } from 'node:crypto';
import type { GuildClerkGoal } from '../../src/market/guildProtocol';
import type { MarketMode, MarketSettlement } from '../../src/market/protocol';
import { guildJournal } from './guild-book';
import { MarketError, type MarketBook } from './book';
import { confirmGuildFill, reserveGuildFill } from './guild-fills';
import { chooseGoalTrade, goalAvailability, goalProgress, type GoalTrade } from './guild-goal-market';
import { maxGoalTrades, recordGoalLog, type GuildGoalRecord } from './guild-goals';
import { postGuildOrder } from './guild-orders';
import { matchGuildOrders } from './guild-matching';
import { dispatchPracticeCaravan } from './guild-caravans';
import { profitSuppliers } from './guild-strategy';
import { shiftUnavailable } from './guild-payroll';
import type { MarketStore } from './store';

export const clerkPollMs = 5_000;
export const clerkWorkMs = 15_000;
const reconcileMs = 30_000;

export type ClerkLiveOrders = {
  enabled: () => boolean;
  sync: (owner: string) => Promise<unknown>;
  execute: (owner: string, action: GoalTrade, expiresAt: number) => Promise<MarketSettlement>;
  match?: (owner: string, id: string) => Promise<MarketSettlement>;
};

function runningRecord(book: MarketBook, id: string) {
  const record = book.guild?.clerkGoals?.[id];
  const shop = record && book.guild?.shops[record.shopId];
  return shop?.status === 'active' && shop.clerkGoalId === id && record?.goal ? { record, shop, goal: record.goal } : undefined;
}

function isDue(goal: GuildClerkGoal, now: number) {
  return (goal.nextRunAt ?? Infinity) <= now || goal.status === 'paused' && goal.expiresAt <= now;
}

function advance(goal: GuildClerkGoal, now: number, pending = false) {
  goal.nextRunAt = pending ? now + reconcileMs : goal.status === 'running' ? Math.min(now + clerkWorkMs, goal.expiresAt) : undefined;
}

function completedAction(record: GuildGoalRecord, pending: NonNullable<GuildGoalRecord['pending']>, now: number,
  receipt?: NonNullable<MarketSettlement['receipts']>[number]) {
  const { action, text } = pending;
  const goal = record.goal!;
  if (action.type === 'list') record.listings.push(action.id);
  if (action.type === 'bid') (record.bids ??= []).push(action.id);
  if (action.type === 'fill') record.deliveries.push(action.id);
  recordGoalLog(goal, action.type === 'fill' ? 'sold' : action.type === 'bid' ? 'bid' : 'listing', text, now,
    { operationId: action.id, receipt });
  record.pending = undefined;
  advance(goal, now);
}

function chooseStep(book: MarketBook, mode: MarketMode, id: string, now: number) {
  const active = runningRecord(book, id);
  if (!active || !isDue(active.goal, now)) return;
  const { record, shop, goal } = active;
  const guild = guildJournal(book, mode, now);
  if (goal.expiresAt <= now && goal.status !== 'expired') {
    goal.status = 'expired';
    recordGoalLog(goal, 'expired', 'The goal reached its time limit.', now);
  }
  if (record.pending) {
    advance(goal, now, true);
    return { owner: record.owner, action: record.pending.action, expiresAt: goal.expiresAt };
  }
  advance(goal, now);
  if (goal.status !== 'running') return;
  goal.progress = goalProgress(guild, shop, record);
  if (goal.kind !== 'strategy' && goal.progress >= goal.quantity) {
    goal.status = 'complete';
    advance(goal, now);
    recordGoalLog(goal, 'complete', goal.kind === 'stock' ? 'The stall reached its stock target.' : 'The sales target settled.', now);
    return;
  }
  if (record.attempts >= maxGoalTrades) {
    goal.status = 'paused';
    advance(goal, now);
    recordGoalLog(goal, 'paused', 'The goal reached its order limit. Review a new goal to continue.', now);
    return;
  }
  const unavailable = goalAvailability(shop, mode, goal, now);
  if (unavailable) return recordGoalLog(goal, 'waiting', unavailable, now);
  const choice = chooseGoalTrade(book, guild, shop, record, mode, now, randomUUID());
  if ('wait' in choice) return recordGoalLog(goal, 'waiting', choice.wait, now);
  record.attempts++;
  const { action } = choice;
  if (mode === 'testnet' && action.type !== 'list') {
    record.pending = choice;
    recordGoalLog(goal, 'waiting', action.type === 'bid' ? 'Confirming the funded bid on Sepolia.' : 'Confirming payment from the funded bid on Sepolia.',
      now, { operationId: action.id });
    advance(goal, now, true);
    return { owner: record.owner, action, expiresAt: goal.expiresAt };
  }
  if (action.type === 'fill') {
    reserveGuildFill(book, mode, record.owner, action, now);
    confirmGuildFill(book, mode, record.owner, action.id, undefined, now);
  } else {
    const order = postGuildOrder(book, mode, record.owner, action, now, goal.expiresAt);
    if (goal.kind === 'strategy' && goal.strategy === 'profit' && action.type === 'list') {
      order.excludedBuyers = profitSuppliers(guild, record, action.item, action.coin);
    }
  }
  completedAction(record, choice, now);
  goal.progress = goalProgress(guild, shop, record);
  return;
}

export class GuildGoalRunner {
  #busy = new Set<MarketMode>();

  constructor(readonly store: MarketStore, readonly live: ClerkLiveOrders, readonly now = Date.now) {}

  start() {
    const poll = () => void this.work().catch(() => undefined);
    const timer = setInterval(poll, clerkPollMs);
    timer.unref();
    poll();
    return () => clearInterval(timer);
  }

  private async work() {
    // A Practice repricing error must never block real funded orders.
    try { dispatchPracticeCaravan(this.store, this.now()); }
    finally { await this.tick(); }
  }

  async tick() {
    const modes: MarketMode[] = this.live.enabled() ? ['fixture', 'testnet'] : ['fixture'];
    await Promise.allSettled(modes.filter((mode) => !this.#busy.has(mode)).map(async (mode) => {
      this.#busy.add(mode);
      try {
        await this.runMode(mode);
        await matchGuildOrders(this.store, mode, this.now(), this.live.match);
      }
      finally { this.#busy.delete(mode); }
    }));
  }

  private async runMode(mode: MarketMode) {
    const now = this.now();
    const due = this.store.read(mode, (book) => Object.values(book.guild?.shops ?? {}).flatMap((shop) => {
      const record = shop.clerkGoalId ? book.guild?.clerkGoals?.[shop.clerkGoalId] : undefined;
      const goal = record?.goal;
      return goal && isDue(goal, now) ? [{ owner: shop.owner, id: goal.id,
        reviewBalances: !record?.pending && goal.status === 'running' && goal.expiresAt > now && !shiftUnavailable(shop, now) }] : [];
    }));
    await Promise.allSettled(due.map(async ({ owner, id, reviewBalances }) => {
      try {
        if (mode === 'testnet' && reviewBalances) await this.live.sync(owner);
        const next = this.store.change(mode, (book) => chooseStep(book, mode, id, this.now()));
        if (!next) return;
        const settlement = await this.live.execute(next.owner, next.action, next.expiresAt);
        this.store.change(mode, (book) => {
          const active = runningRecord(book, id);
          if (!active?.record.pending || active.record.pending.action.id !== next.action.id) return;
          const { record, shop, goal } = active;
          const now = this.now();
          if (settlement.status === 'confirmed') {
            completedAction(record, record.pending!, now, settlement.receipts?.at(-1));
            goal.progress = goalProgress(guildJournal(book, mode, now), shop, record);
          } else if (settlement.status === 'failed') {
            record.pending = undefined;
            if (goal.status === 'running') goal.status = 'paused';
            advance(goal, now);
            recordGoalLog(goal, 'paused', settlement.message || 'Sepolia did not settle this order. Review it before resuming.', now,
              { operationId: next.action.id, receipt: settlement.receipts?.at(-1) });
          }
        });
      } catch (error) {
        this.store.change(mode, (book) => {
          const active = runningRecord(book, id);
          if (!active) return;
          const { goal, record } = active;
          if (goal.status === 'running' || record.pending) {
            const now = this.now();
            const reason = record.pending ? 'Checking the original order before trying any new trade.'
              : mode === 'testnet' ? 'Waiting for verified Sepolia balances and permissions.' : 'The market changed. I’ll check the board again.';
            recordGoalLog(goal, 'waiting', error instanceof MarketError ? error.message : reason, now,
              record.pending ? { operationId: record.pending.action.id } : undefined);
            advance(goal, now, Boolean(record.pending));
          }
        });
      }
    }));
  }
}
