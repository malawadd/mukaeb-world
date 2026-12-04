import type { Operation, OperationRequest, OperationResult } from '../../../../src/integrations/contracts';
import { ProviderFailure, type Provider, type ProviderContext, type SurveyChoice } from '../../provider';
import { accountBalance } from './mirror';
import { configuredAccounts, testTransferFeeCap, tinybarsPerCredit, transfer, type TestAccounts } from './signing';

const network = 'Hedera testnet';
const missingConfiguration = 'Configure distinct funded Hedera testnet treasury and NPC accounts, their DER keys, and a supplier account.';

export function assessBudget(budget: number, cost: number, recommendation?: SurveyChoice) {
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 30 || !Number.isSafeInteger(cost) || cost < 1 || cost > 30) {
    throw new ProviderFailure('Enter whole credits between 1 and 30 for the budget and cost.', 'denied');
  }
  const cheapCost = Math.ceil(cost / 2);
  const available = cost <= budget ? 'full' : cheapCost <= budget ? 'cheap' : 'defer';
  const choice = recommendation === 'defer' || (recommendation === 'cheap' && cheapCost <= budget) ? recommendation : available;
  const income = choice === 'defer' ? 0 : budget;
  const expense = choice === 'full' ? cost : choice === 'cheap' ? cheapCost : 0;
  return { choice, income, expense, margin: income - expense };
}

function activeAssessment(operation: Operation | undefined) {
  if (operation?.station !== 'hedera' || operation.action !== 'assess' || operation.mode !== 'testnet' || operation.status !== 'ready') {
    throw new ProviderFailure('Start with a fresh testnet survey assessment.', 'denied');
  }
  const plan = operation.data?.choice;
  if (plan === 'defer') throw new ProviderFailure('This survey was deferred. No transfers are needed.', 'denied');
  if (plan !== 'full' && plan !== 'cheap') throw new ProviderFailure('The survey assessment is incomplete.', 'denied');
  return assessBudget(operation.input.budget, operation.input.cost, plan);
}

async function settle(accounts: TestAccounts, context: ProviderContext, assessmentId: string): Promise<OperationResult> {
  const plan = activeAssessment(context.previous(assessmentId));
  const income = plan.income * tinybarsPerCredit;
  const expense = plan.expense * tinybarsPerCredit;
  if (!context.stepState('hedera-income')) {
    const treasury = await accountBalance(accounts.treasury);
    if (treasury < income + testTransferFeeCap) throw new ProviderFailure('The Hedera testnet treasury needs more test HBAR.');
    const npc = await accountBalance(accounts.npc);
    if (npc + income < expense + testTransferFeeCap) throw new ProviderFailure('Fund the Hedera NPC with enough test HBAR for its operating fee.');
  }
  const incomeReceipt = await transfer(context, accounts, 'income', income);
  const expenseReceipt = await transfer(context, accounts, 'expense', expense);
  return {
    status: 'confirmed', message: 'Hedera Mirror Node confirmed the survey payment and operating expense.',
    data: { ...plan, incomeTinybars: income, expenseTinybars: expense, unit: 'lab credits' },
    receipts: [incomeReceipt, expenseReceipt],
  };
}

async function run(request: OperationRequest, context: ProviderContext): Promise<OperationResult> {
  if (request.station !== 'hedera' || request.mode !== 'testnet') throw new ProviderFailure('Hedera requires a testnet operation.');
  const accounts = configuredAccounts();
  if (!accounts) throw new ProviderFailure(missingConfiguration);
  if (request.action === 'settle') return settle(accounts, context, request.input.assessmentId);
  if (request.action !== 'assess') throw new ProviderFailure('Choose a survey assessment first.', 'denied');

  const { budget, cost } = request.input;
  assessBudget(budget, cost);
  const balance = await accountBalance(accounts.npc);
  const recommendation = await context.recommend({ budget, cost });
  const plan = assessBudget(budget, cost, recommendation.choice);
  return {
    status: 'ready',
    message: plan.choice === 'defer' ? 'The quartermaster deferred the survey.' : 'The quartermaster has an affordable testnet survey plan.',
    data: { ...plan, npcTinybars: balance, unit: 'lab credits', ...(recommendation.text ? { explanation: recommendation.text } : {}) },
    receipts: [{ kind: 'read', reference: accounts.npc, url: `https://hashscan.io/testnet/account/${accounts.npc}` }],
  };
}

export const hederaProvider: Provider = {
  status: () => configuredAccounts() ? { network, testnet: true } : { network, testnet: false, reason: missingConfiguration },
  run,
};
