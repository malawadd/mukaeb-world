import { isAddress } from 'viem';
import type { Receipt } from '../../src/integrations/contracts';
import { askIsolatedCodex } from '../integrations/model';
import { OperationPending, ProviderFailure, type ProviderContext } from '../integrations/provider';
import { HederaConsensusRejection, legacyAssociationFailedOnFee, lotSauce, operatingReserve, quoteSauce, swapFeeLimit, verifySauceAssociation, verifySaucerSwap,
  workerAccount, type SaucerOrder, type WorkerAccount } from './hedera-chain';
import { associationStep, legacyAssociationStep, marketHederaTreasury, marketHederaWorker, pendingHederaReference, requireMarketHederaWorker,
  submitSauceAssociation, submitSaucerSwap, swapStep, verifyWorkerKey } from './hedera-signing';

const planStep = 'market-hedera-plan';
const quoteLifetime = 85_000;
const tradeChoices = {
  small: { inputTinybars: 500_000, units: 1 },
  standard: { inputTinybars: 1_000_000, units: 2 },
} as const;
type TradeChoice = keyof typeof tradeChoices;
type Choice = TradeChoice | 'hold';
export type MarketRestockFacts = { stock: number; demand: number };
type Plan = {
  choice: TradeChoice; reason: string; minimumSauce: string; expectedSauce: string;
  expiresAt: number; order: SaucerOrder;
};
export type MarketRestockResult = {
  choice: Choice; reason: string; units: number; receipts: Receipt[]; source: 'codex' | 'policy';
  inputTinybars?: number; outputSauceBaseUnits?: string; feeTinybars?: number;
};

const decisionSchema = {
  type: 'object', additionalProperties: false, required: ['choice', 'reason'],
  properties: { choice: { type: 'string', enum: ['hold', 'small', 'standard'] }, reason: { type: 'string' } },
};

function hold(reason: string, source: MarketRestockResult['source'] = 'policy'): MarketRestockResult {
  return { choice: 'hold', units: 0, reason, receipts: [], source };
}

function isTradeChoice(value: unknown): value is TradeChoice {
  return value === 'small' || value === 'standard';
}

function isStockValue(value: number) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 99;
}

function reasonText(value: unknown) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return text.length <= 220 ? text : '';
}

export function parseMarketDecision(input: unknown, allowed: TradeChoice[]) {
  if (!input || typeof input !== 'object' || !('choice' in input) || !('reason' in input)
    || Object.keys(input).length !== 2) return;
  const { choice, reason } = input;
  const explanation = reasonText(reason);
  if (!explanation || !(choice === 'hold' || isTradeChoice(choice) && allowed.includes(choice))) return;
  return { choice, reason: explanation };
}

function affordable(balance: number, input: number) {
  return balance >= input + swapFeeLimit + operatingReserve;
}

async function chooseRestock(account: WorkerAccount, facts: MarketRestockFacts): Promise<Plan | MarketRestockResult> {
  const needed = facts.demand - facts.stock;
  const quotedAt = Date.now();
  const candidates = (await Promise.all((Object.keys(tradeChoices) as TradeChoice[]).map(async (choice) => {
    const offer = tradeChoices[choice];
    if (offer.units > needed || !affordable(account.balance, offer.inputTinybars)) return null;
    const expected = await quoteSauce(offer.inputTinybars).catch(() => null);
    if (expected === null) return null;
    const minimum = expected * 99n / 100n;
    if (minimum < BigInt(offer.units) * lotSauce) return null;
    return { choice, ...offer, expectedSauce: expected.toString(), minimumSauce: minimum.toString() };
  }))).filter((candidate) => candidate !== null);

  if (!candidates.length) return hold('I’m holding the order. The live offers don’t cover the requested stock within my reserve.');
  const prompt = [
    'You are the Glasswind quartermaster in a fictional desert market. Return one typed choice and a short reason. Use no tools.',
    'Choose hold, or one of the exact live SaucerSwap offers provided. Never invent or modify amounts.',
    'Compare demand, stock, costs and output. Avoid unnecessary spend. Keep the working reserve for later orders.',
    'HBAR quantities are in tinybars. SAUCE quantities are in millionths. Keep the reason under 220 characters.',
    JSON.stringify({ ...facts, availableTinybars: account.balance, reserveTinybars: operatingReserve,
      feeCeilingTinybars: swapFeeLimit, candidates }),
  ].join('\n');
  const decision = parseMarketDecision(await askIsolatedCodex(prompt, decisionSchema).catch(() => null), candidates.map((item) => item.choice));
  if (!decision) return hold('I couldn’t verify a decision for this offer. No trade was sent.');
  if (decision.choice === 'hold') return hold(decision.reason, 'codex');
  const selected = candidates.find((item) => item.choice === decision.choice);
  if (!selected) return hold('That offer is no longer within my limits.');
  const expiresAt = quotedAt + quoteLifetime;
  return {
    choice: selected.choice, reason: decision.reason, expectedSauce: selected.expectedSauce,
    minimumSauce: selected.minimumSauce, expiresAt,
    order: { account: account.account, recipient: account.recipient, inputTinybars: selected.inputTinybars,
      minimumSauce: selected.minimumSauce, deadline: Math.floor(expiresAt / 1000) },
  };
}

function savedPlan(reference: string): Plan {
  try {
    const plan = JSON.parse(reference) as Plan;
    const { order, choice } = plan;
    if (!isTradeChoice(choice) || !reasonText(plan.reason) || !/^0\.0\.[1-9]\d{0,17}$/.test(order.account)
      || !isAddress(order.recipient) || order.inputTinybars !== tradeChoices[choice].inputTinybars
      || !/^\d{1,16}$/.test(order.minimumSauce) || order.minimumSauce !== plan.minimumSauce
      || BigInt(order.minimumSauce) < BigInt(tradeChoices[choice].units) * lotSauce
      || !Number.isSafeInteger(plan.expiresAt) || order.deadline !== Math.floor(plan.expiresAt / 1000)) throw Error();
    return plan;
  } catch { throw new ProviderFailure('The saved worker trade is invalid.', 'failed'); }
}

export function marketWorkerReadiness() { return marketHederaWorker() !== undefined; }

export async function runMarketRestock(context: ProviderContext, facts: MarketRestockFacts): Promise<MarketRestockResult> {
  if (!isStockValue(facts.stock) || !isStockValue(facts.demand)) {
    throw new ProviderFailure('Invalid demand or inventory for this worker job.', 'denied');
  }
  const reference = pendingHederaReference(context, swapStep);
  const prior = context.stepState(planStep);
  if (reference && !prior?.receipt) throw new OperationPending('The submitted trade has no recorded plan and will not be repeated.');
  let plan = prior?.receipt ? savedPlan(prior.receipt.reference) : undefined;
  if (!plan) {
    if (process.env.MUKAEB_LAB_CODEX === '0') return hold('The worker has no live model for this shift. No trade was sent.');
    if (facts.stock >= facts.demand) return hold('The shelf already covers today’s orders.');
    const worker = requireMarketHederaWorker();
    const account = await workerAccount(worker.account);
    verifyWorkerKey(worker, account);
    if (!account.associated) throw new ProviderFailure('Associate SAUCE with the worker’s Hedera testnet account first.', 'denied');
    const decision = await chooseRestock(account, facts);
    if ('receipts' in decision) return decision;
    const checkpoint = { kind: 'simulation', reference: JSON.stringify(decision) } as const;
    if (prior?.inflight) context.reconcileStep(planStep, checkpoint);
    else await context.step(planStep, async () => checkpoint);
    plan = savedPlan(context.stepState(planStep)?.receipt?.reference ?? checkpoint.reference);
  }

  let transactionId = reference;
  if (!transactionId) {
    if (plan.expiresAt <= Date.now()) throw new ProviderFailure('The worker’s quote expired. Ask for a fresh restock.', 'denied');
    const worker = requireMarketHederaWorker();
    if (plan.order.account !== worker.account || tradeChoices[plan.choice].units > facts.demand - facts.stock) {
      throw new ProviderFailure('The saved trade no longer fits the shop’s demand or account.', 'denied');
    }
    const [account, latest] = await Promise.all([workerAccount(worker.account), quoteSauce(plan.order.inputTinybars)]);
    verifyWorkerKey(worker, account);
    if (!account.associated || !affordable(account.balance, plan.order.inputTinybars)
      || account.recipient !== plan.order.recipient || latest < BigInt(plan.minimumSauce)) {
      throw new ProviderFailure('The reserve, token association or price changed. Ask for a fresh restock.', 'denied');
    }
    transactionId = await submitSaucerSwap(context, worker, plan.order);
  }
  const result = await verifySaucerSwap(transactionId, plan.order).catch((error: unknown) => {
    if (error instanceof HederaConsensusRejection) context.reconcileStep(swapStep, error.receipt);
    throw error;
  });
  context.reconcileStep(swapStep, result.receipt);
  return { choice: plan.choice, reason: plan.reason, units: tradeChoices[plan.choice].units, source: 'codex',
    inputTinybars: plan.order.inputTinybars, outputSauceBaseUnits: result.outputSauceBaseUnits,
    feeTinybars: result.feeTinybars, receipts: [result.receipt] };
}

export async function prepareHederaMarketAccount(context: ProviderContext): Promise<Receipt[]> {
  const worker = requireMarketHederaWorker();
  const treasury = marketHederaTreasury();
  let reference = pendingHederaReference(context, associationStep);
  if (!reference) {
    const account = await workerAccount(worker.account);
    verifyWorkerKey(worker, account);
    if (account.associated) return [];
    const previous = pendingHederaReference(context, legacyAssociationStep);
    if (previous && !(await legacyAssociationFailedOnFee(previous, worker.account))) {
      const verified = await verifySauceAssociation(previous, worker.account);
      context.reconcileStep(legacyAssociationStep, verified);
      return [verified];
    }
    reference = await submitSauceAssociation(context, worker, account, treasury, await workerAccount(treasury.account));
  }
  const receipt = await verifySauceAssociation(reference, worker.account, treasury.account);
  context.reconcileStep(associationStep, receipt);
  return [receipt];
}
