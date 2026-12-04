import type { OperationRequest, OperationResult, StationId } from '../../src/integrations/contracts';
import type { ProviderContext } from './provider';

const denied = (message: string): OperationResult => ({ status: 'denied', message });
const ready = (message: string, data: OperationResult['data']): OperationResult => ({ status: 'ready', message, data });
const simulated = (id: string, message: string, data?: OperationResult['data']): OperationResult => ({
  status: 'confirmed', message, data, receipts: [{ kind: 'simulation', reference: `fixture:${id}` }],
});

export const greetings: Record<StationId, string> = {
  ens: 'The seal is just a name. Read what the contact says they can do before you choose.',
  hedera: 'Tell me what the storm survey is worth and what a full scan would cost.',
  uniswap: 'Two sun tiles will finish the mosaic. See how many salt tiles you can spare.',
  tachi: 'The courier fee stays in escrow until the survey arrives with both route seals.',
  bloxchain: 'One seal requests, one reviews, and one executes. The vault checks each role.',
};

export function fixtureOperation(request: OperationRequest, context: ProviderContext, now = Date.now()): OperationResult {
  const { id, action, input } = request;
  if (action === 'resolve') {
    const matched = input.seal === 'storm';
    const capability = matched ? 'storm-mapper' : 'supply-broker';
    return ready(matched ? 'The storm mapper shares a route through the salt flats.' : 'This contact deals in caravan supplies.', {
      name: `${input.seal}.fixture.eth`, capability, endpoint: null, matched,
    });
  }
  if (action === 'assess') {
    const cheap = Math.ceil(input.cost / 2);
    const choice = input.cost <= input.budget ? 'full' : cheap <= input.budget ? 'cheap' : 'defer';
    const expense = choice === 'full' ? input.cost : choice === 'cheap' ? cheap : 0;
    const income = choice === 'defer' ? 0 : input.budget;
    return ready(choice === 'defer' ? 'Defer the survey and avoid a loss.' : `The ${choice} survey fits the caravan budget.`, {
      choice, income, expense, margin: income - expense,
    });
  }
  if (action === 'settle') {
    const prior = context.previous(input.assessmentId);
    if (prior?.action !== 'assess' || prior.data?.choice === 'defer') return denied('There is no affordable survey to settle.');
    return simulated(id, 'The simulated survey payment and supply expense are recorded.', prior.data);
  }
  if (action === 'quote') {
    const output = Math.floor(input.offer * 8) / 10;
    const minimum = Math.floor(output * 9) / 10;
    return ready('Fixture quote for exchanging salt tiles for sun tiles.', { output, minimum, expiresAt: now + 45_000 });
  }
  if (action === 'swap') {
    const prior = context.previous(input.quoteId);
    if (prior?.action !== 'quote' || Number(prior.data?.expiresAt) <= now) return denied('Refresh the expired quote.');
    if (Number(prior.data?.minimum) < 2) return denied('The minimum output does not meet the mosaic recipe.');
    return simulated(id, 'The broker exchanged the fixture tiles.', { output: Number(prior.data?.output) });
  }
  if (action === 'fund') return simulated(id, 'The courier fee is in simulated escrow.', { jobId: id, expiresAt: now + 60_000 });
  if (action === 'deliver') {
    const fund = context.previous(input.jobId);
    if (Number(fund?.data?.expiresAt) <= now) return denied('The delivery deadline passed. Claim the refund instead.');
    return input.seals.includes('ridge') && input.seals.includes('well')
      ? simulated(id, 'Both seals match. The fixture escrow released the courier fee.')
      : denied('The survey is missing a route seal. Escrow remains locked.');
  }
  if (action === 'refund') {
    const fund = context.previous(input.jobId);
    return Number(fund?.data?.expiresAt) <= now
      ? simulated(id, 'Expired fixture escrow refunded the fee.') : denied('The delivery deadline has not passed.');
  }
  if (action === 'reject') return {
    status: 'denied', message: 'The requester cannot authorize its own vault execution.',
    receipts: [{ kind: 'simulation', reference: `fixture:${id}` }],
  };
  if (action === 'open') return simulated(id, 'The reviewer approved and the executor opened the vault.');
  return denied('This action is unavailable in fixture mode.');
}
