import { isAddressEqual, isHex, type Address, type Hex } from 'viem';
import { MarketError } from './book';

export const freightCatalogPath = '/api/market/guild/discovery/resources';
export const freightQuotePath = '/api/market/guild/freight-quote';
export const freightNetwork = 'eip155:84532';
export const freightUsdc = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
export const freightPrice = '10000';
export const freightTimeout = 180;
export const freightEstimate = 'Glasswind to Windscar · 2 hours · covered freight recommended';
export const freightTotal = '0.01 test USDC';
export const freightPaymentTypes = { TransferWithAuthorization: [
  { name: 'from', type: 'address' }, { name: 'to', type: 'address' }, { name: 'value', type: 'uint256' },
  { name: 'validAfter', type: 'uint256' }, { name: 'validBefore', type: 'uint256' }, { name: 'nonce', type: 'bytes32' },
] } as const;

export type FreightAuthorization = {
  from: Address; to: Address; value: string; validAfter: string; validBefore: string; nonce: Hex;
};

const freightResponse = { estimate: freightEstimate };
const publishedAt = new Date().toISOString();
const freightExtension = { bazaar: {
  info: { input: { type: 'http', method: 'GET' }, output: { type: 'json', example: freightResponse } },
  schema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['input'], properties: {
    input: { type: 'object', required: ['type', 'method'], properties: {
      type: { const: 'http' }, method: { const: 'GET' },
    } },
    output: { type: 'object', properties: { type: { const: 'json' }, example: { type: 'object' } } },
  } },
} };

export function freightListing(origin: string, payTo: Address) {
  const resource = { url: new URL(freightQuotePath, origin).href, description: 'Covered freight routing and travel estimate',
    mimeType: 'application/json', serviceName: 'Guild Freight Desk', tags: ['freight', 'travel'] };
  const accepted = { scheme: 'exact', network: freightNetwork, amount: freightPrice, asset: freightUsdc,
    payTo, maxTimeoutSeconds: freightTimeout, extra: { name: 'USDC', version: '2', assetTransferMethod: 'eip3009' } };
  return { x402Version: 2, resource, accepts: [accepted], extensions: freightExtension };
}

export function freightCatalog(origin: string, payTo: Address) {
  const { resource, accepts, extensions } = freightListing(origin, payTo);
  return { x402Version: 2, items: [{ resource: resource.url, description: resource.description,
    serviceName: resource.serviceName, tags: resource.tags, type: 'http', x402Version: 2, lastUpdated: publishedAt, accepts, extensions }],
  pagination: { limit: 1, offset: 0, total: 1 } };
}

export function paymentRequired(origin: string, recipient: Address) {
  return Response.json({ error: 'Freight estimates require test USDC.' }, { status: 402,
    headers: { 'Payment-Required': encodeFreightHeader(freightListing(origin, recipient)), 'Cache-Control': 'no-store' } });
}

export function encodeFreightHeader(value: unknown) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64');
}

export function decodeFreightHeader(value: string | null) {
  if (!value || value.length > 8192 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new MarketError('The freight desk sent an invalid payment header.');
  }
  try { return JSON.parse(Buffer.from(value, 'base64').toString('utf8')) as unknown; }
  catch { throw new MarketError('The freight desk sent an invalid payment header.'); }
}

type FreightListing = ReturnType<typeof freightListing>;
type Requirements = FreightListing['accepts'][number];
export type FreightPayment = Omit<FreightListing, 'accepts'> & {
  accepted: Requirements;
  payload: { authorization: FreightAuthorization; signature: Hex };
};

export function makeFreightPayment(required: FreightListing, authorization: FreightAuthorization, signature: Hex): FreightPayment {
  const { accepts, ...details } = required;
  return { ...details, accepted: accepts[0], payload: { authorization, signature } };
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function validateFreightListing(value: unknown, origin: string, recipient: Address): FreightListing {
  const expected = freightListing(origin, recipient);
  const fields = record(value);
  const [required] = Array.isArray(fields.accepts) ? fields.accepts : [];
  validatePaymentRequirements(required, expected.accepts[0]);
  if (fields.x402Version !== 2 || record(fields.resource).url !== expected.resource.url || !Array.isArray(fields.accepts)
    || fields.accepts.length !== 1) throw new MarketError('The freight service does not match the Guild catalogue.');
  return expected;
}

export function validatePaymentRequirements(value: unknown, expected: Requirements) {
  const offer = record(value);
  const extra = record(offer.extra);
  if (offer.scheme !== expected.scheme || offer.network !== expected.network || offer.asset !== expected.asset
    || offer.payTo !== expected.payTo || offer.amount !== expected.amount || offer.maxTimeoutSeconds !== expected.maxTimeoutSeconds
    || extra.assetTransferMethod !== 'eip3009' || extra.name !== 'USDC' || extra.version !== '2') {
    throw new MarketError('The freight price, asset, network, or payee failed the Guild policy.');
  }
}

export function parseFreightPayment(value: unknown, required: FreightListing, expected: FreightAuthorization) {
  const wire = record(value);
  validatePaymentRequirements(wire.accepted, required.accepts[0]);
  if (wire.x402Version !== 2 || record(wire.resource).url !== required.resource.url) {
    throw new MarketError('This payment belongs to another service.');
  }
  const payload = record(wire.payload);
  const auth = record(payload.authorization);
  const signature = payload.signature;
  if (Object.entries(expected).some(([key, entry]) => entry !== auth[key]) || typeof signature !== 'string'
    || !isHex(signature) || signature.length !== 132 || isAddressEqual(expected.from, expected.to)) {
    throw new MarketError('The freight authorization does not match the journaled quote.');
  }
  return makeFreightPayment(required, expected, signature);
}

export function freightNonce(value: unknown) {
  const nonce = record(record(record(value).payload).authorization).nonce;
  if (typeof nonce !== 'string' || !isHex(nonce) || nonce.length !== 66) throw new MarketError('Invalid freight authorization ID.');
  return nonce;
}

export function quoteResponse(hash: Hex, payer: Address) {
  return Response.json(freightResponse, { headers: { 'Cache-Control': 'no-store',
    'Payment-Response': encodeFreightHeader({ success: true, network: freightNetwork, transaction: hash, payer }) } });
}
