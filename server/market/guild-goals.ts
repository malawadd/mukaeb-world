import { guildCatalog, guildStrategies, type GuildClerkGoal, type GuildClerkLog, type GuildCommand, type GuildGoalCommand } from '../../src/market/guildProtocol';
import type { MarketMode } from '../../src/market/protocol';
import { MarketError, type MarketBook } from './book';
import { day, guildJournal, ownedShop, requestOnce, type GuildJournal, type GuildShopState } from './guild-book';
import { broadGuildStockRequest, interpretGuildGoal } from './guild-goal-intent';
import { goalAvailability, goalProgress, goalTerms, starterGoalTerms, type GoalTrade } from './guild-goal-market';
import { answerGuildClerk, guildClerkQuestion } from './guild-goal-status';
import { reviewStrategy, strategyIntent, strategyTrade } from './guild-strategy';
import type { MarketStore } from './store';

type Proposal = Extract<GuildGoalCommand, { type: 'propose-goal' }>;
type Control = Exclude<GuildGoalCommand, Proposal>;
type Interpretation = Awaited<ReturnType<typeof interpretGuildGoal>>;
type GoalReply = { guildGoal?: GuildClerkGoal; message: string; dialogueSource?: 'ai' | 'authored' };
export type GuildGoalRecord = {
  owner: string; shopId: string; message: string; source: Interpretation['source']; goal?: GuildClerkGoal;
  draftUntil: number; listings: string[]; bids?: string[]; deliveries: string[]; attempts: number;
  pending?: { action: GoalTrade; text: string };
};

export const goalDraftLife = 10 * 60_000;
export const goalLife = day;
export const maxGoalTrades = 12;

export function isGuildGoalCommand(action: GuildCommand): action is GuildGoalCommand {
  return action.type === 'propose-goal' || action.type === 'start-goal' || action.type === 'pause-goal' || action.type === 'resume-goal';
}

function ownedRecord(guild: GuildJournal, shop: GuildShopState, id: string) {
  const record = guild.clerkGoals?.[id];
  if (record && (record.owner !== shop.owner || record.shopId !== shop.id)) throw new MarketError('That goal belongs to another stall.');
  return record;
}

function reply(record: GuildGoalRecord): GoalReply {
  return { guildGoal: record.goal, message: record.goal?.reason ?? record.message, dialogueSource: record.source };
}

export function recordGoalLog(goal: GuildClerkGoal, kind: GuildClerkLog['kind'], text: string, at: number,
  evidence?: Pick<GuildClerkLog, 'operationId' | 'receipt'>) {
  const last = goal.log.at(-1);
  goal.reason = text;
  if (last?.kind === kind && last.text === text && last.operationId === evidence?.operationId) return;
  goal.log = [...goal.log.slice(-15), { kind, text, at, ...evidence }];
}

function saveProposal(book: MarketBook, mode: MarketMode, owner: string, action: Proposal, interpretation: Interpretation, now: number) {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  const existing = ownedRecord(guild, shop, action.id);
  if (existing) {
    requestOnce(guild, owner, `goal-proposal:${action.id}`, { message: action.message.trim() });
    return reply(existing);
  }
  const strategy = strategyIntent(action.message);
  const terms = strategy ? reviewStrategy(shop, strategy)
    : interpretation.intent ? goalTerms(book, guild, shop, mode, interpretation.intent, now)
    : broadGuildStockRequest(action.message) ? starterGoalTerms(book, guild, shop, mode, action.message, now)
      : 'Give me one goal, like “keep 4 rough hide stocked at up to 3 GLASS” or “sell 2 copper ore for at least 2 GLASS.”';
  if (typeof terms === 'string') return { message: terms, dialogueSource: interpretation.source };
  requestOnce(guild, owner, `goal-proposal:${action.id}`, { message: action.message.trim() });
  const record: GuildGoalRecord = { owner, shopId: shop.id, message: '', source: interpretation.source,
    draftUntil: now + goalDraftLife, listings: [], deliveries: [], attempts: 0 };
  (guild.clerkGoals ??= {})[action.id] = record;
  if (terms.kind === 'strategy') {
    const strategy = guildStrategies[terms.strategy];
    record.goal = { ...terms, id: action.id, summary: strategy.description, status: 'draft',
      quantity: maxGoalTrades, expiresAt: record.draftUntil, progress: 0, log: [] };
    const unavailable = goalAvailability(shop, mode, terms, now);
    const next = strategyTrade(book, guild, shop, record, terms, mode, now, 'preview');
    record.goal.preview = 'wait' in next ? next.wait : next.text;
    record.goal.reason = unavailable;
    record.message = unavailable ?? record.goal.preview;
    return reply(record);
  }
  const { kind, quantity, item, limit, coin } = terms;
  const name = guildCatalog[item].name.toLowerCase();
  const summary = kind === 'stock' ? `Stock ${quantity} ${name}. Pay up to ${limit} ${coin} each.`
    : `Sell ${quantity} ${name} for at least ${limit} ${coin} each.`;
  record.message = 'Review the goal before handing it to the clerk.';
  record.goal = { ...terms, id: action.id, summary, status: 'draft', expiresAt: record.draftUntil, progress: 0, log: [] };
  const unavailable = goalAvailability(shop, mode, terms, now);
  if (unavailable) record.goal.reason = unavailable;
  return reply(record);
}

export async function proposeGuildGoal(store: MarketStore, mode: MarketMode, owner: string, action: Proposal,
  interpret = interpretGuildGoal, time = Date.now): Promise<GoalReply> {
  const question = guildClerkQuestion(action.message);
  if (question) return { message: store.read(mode, (book) => answerGuildClerk(book, mode, owner, question, time())), dialogueSource: 'authored' };
  if (strategyIntent(action.message)) {
    return store.change(mode, (book) => saveProposal(book, mode, owner, action, { intent: null, source: 'authored' }, time()));
  }
  const prepared = store.read(mode, (book) => {
    const now = time();
    const guild = guildJournal(book, mode, now);
    const shop = ownedShop(guild, owner);
    const previous = ownedRecord(guild, shop, action.id);
    if (previous) requestOnce(guild, owner, `goal-proposal:${action.id}`, { message: action.message.trim() });
    const starter = !previous && broadGuildStockRequest(action.message) ? starterGoalTerms(book, guild, shop, mode, action.message, now) : undefined;
    return { shop, previous, starter };
  });
  if (prepared.previous) return reply(prepared.previous);
  if (typeof prepared.starter === 'string') return { message: prepared.starter, dialogueSource: 'authored' };
  const interpretation = prepared.starter ? { intent: null, source: 'authored' as const } : await interpret(action.message, prepared.shop);
  return store.change(mode, (book) => saveProposal(book, mode, owner, action, interpretation, time()));
}

export function controlGuildGoal(book: MarketBook, mode: MarketMode, owner: string, action: Control, now = Date.now()): GoalReply {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  const record = ownedRecord(guild, shop, action.type === 'start-goal' ? action.id : action.goalId);
  if (!record?.goal) throw new MarketError('Review a goal for your stall first.');
  const { goal } = record;
  if (!requestOnce(guild, owner, action.id, action)) return reply(record);
  if (goal.expiresAt <= now) {
    goal.status = 'expired';
    goal.nextRunAt = record.pending ? now : undefined;
    recordGoalLog(goal, 'expired', 'That goal has expired. Review a fresh goal to continue.', now);
    return reply(record);
  }
  if (action.type === 'start-goal') {
    if (goal.status !== 'draft') return reply(record);
    const current = shop.clerkGoalId ? guild.clerkGoals?.[shop.clerkGoalId] : undefined;
    if (current?.pending) throw new MarketError('Wait for the previous order to reconcile before replacing this goal.');
    const unavailable = goalAvailability(shop, mode, goal, now);
    if (unavailable) throw new MarketError(unavailable);
    if (current?.goal && current.goal.status === 'running') {
      current.goal.status = 'paused';
      current.goal.nextRunAt = undefined;
      recordGoalLog(current.goal, 'paused', 'This goal was replaced by the owner.', now);
    }
    shop.clerkGoalId = goal.id;
    goal.expiresAt = now + goalLife;
    goal.progress = goalProgress(guild, shop, record);
    goal.status = 'running';
    goal.nextRunAt = now;
    recordGoalLog(goal, 'started', 'The clerk started watching this market.', now);
    return reply(record);
  }
  if (shop.clerkGoalId !== goal.id || (goal.status !== 'running' && goal.status !== 'paused')) {
    throw new MarketError('Choose your current clerk goal.');
  }
  if (action.type === 'pause-goal') {
    goal.status = 'paused';
    goal.nextRunAt = record.pending ? now : undefined;
    recordGoalLog(goal, 'paused', record.pending ? 'Clerk paused. The original order is still settling.' : 'Clerk paused by the owner.', now);
  } else {
    const unavailable = goalAvailability(shop, mode, goal, now);
    if (unavailable) throw new MarketError(unavailable);
    goal.status = 'running';
    goal.nextRunAt = now;
    recordGoalLog(goal, 'resumed', 'The clerk resumed watching this market.', now);
  }
  return reply(record);
}
