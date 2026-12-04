import { stationIds, type OperationRequest, type StationId } from '../../src/integrations/contracts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isOperationId = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);
const numberBetween = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const hasOnly = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));

function body(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function parseRequest(value: unknown, setup = false): OperationRequest | undefined {
  const request = body(value);
  if (!request || !hasOnly(request, ['id', 'mode', 'station', 'action', 'input']) || !isOperationId(request.id)
    || typeof request.station !== 'string' || !stationIds.includes(request.station as StationId)
    || (request.mode !== 'fixture' && request.mode !== 'testnet') || typeof request.action !== 'string') return;
  const { station, action } = request;
  const input = body(request.input);
  if (!input) return;

  const valid = (() => {
    if (action === 'provision') return setup && request.mode === 'testnet'
      && ['ens', 'tachi', 'bloxchain'].includes(station) && hasOnly(input, []);
    if (action === 'narrate') return hasOnly(input, ['beat']) && (input.beat === 'greeting' || input.beat === 'result');
    if (station === 'ens') return action === 'resolve' && hasOnly(input, ['seal']) && (input.seal === 'storm' || input.seal === 'supply');
    if (station === 'hedera') return action === 'assess'
      ? hasOnly(input, ['budget', 'cost']) && numberBetween(input.budget, 1, 30) && numberBetween(input.cost, 1, 30)
      : action === 'settle' && hasOnly(input, ['assessmentId']) && isOperationId(input.assessmentId);
    if (station === 'uniswap') return action === 'quote' ? hasOnly(input, ['offer']) && numberBetween(input.offer, 1, 20)
      : action === 'swap' && hasOnly(input, ['quoteId']) && isOperationId(input.quoteId);
    if (station === 'tachi') {
      if (action === 'fund') return hasOnly(input, ['route']) && (input.route === 'sheltered' || input.route === 'shortcut');
      if (action === 'refund') return hasOnly(input, ['jobId']) && isOperationId(input.jobId);
      return action === 'deliver' && hasOnly(input, ['jobId', 'seals']) && isOperationId(input.jobId)
        && Array.isArray(input.seals) && input.seals.length <= 2 && new Set(input.seals).size === input.seals.length
        && input.seals.every((seal) => seal === 'ridge' || seal === 'well');
    }
    return (action === 'reject' && hasOnly(input, []))
      || (action === 'open' && hasOnly(input, ['denialId']) && isOperationId(input.denialId));
  })();
  return valid ? request as OperationRequest : undefined;
}

export function relatedOperation(request: OperationRequest) {
  if (request.action === 'settle') return request.input.assessmentId;
  if (request.action === 'swap') return request.input.quoteId;
  if (request.action === 'open') return request.input.denialId;
  if (request.action === 'deliver' || request.action === 'refund') return request.input.jobId;
  return undefined;
}

export function actionClaim(request: OperationRequest) {
  const related = relatedOperation(request);
  if (request.action === 'deliver' && request.input.seals.length !== 2) return null;
  if (request.action === 'deliver' || request.action === 'refund') return `${request.mode}:${request.station}:close:${related}`;
  return related ? `${request.mode}:${request.station}:${request.action}:${related}` : null;
}

export const writesNetwork = (request: OperationRequest) =>
  request.mode === 'testnet' && ['provision', 'settle', 'swap', 'fund', 'deliver', 'refund', 'open'].includes(request.action);
