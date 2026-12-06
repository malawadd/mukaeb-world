import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createPublicClient, erc20Abi, getAddress, http, isAddressEqual, isHex, parseAbi, parseEventLogs, verifyTypedData,
  zeroAddress, type Address, type Hex, type TransactionReceipt } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';
import { OperationPending } from '../integrations/provider';
import { MarketError } from './book';
import { freightNetwork, freightPaymentTypes, freightPrice, freightUsdc, type FreightAuthorization,
  type FreightPayment } from './guild-freight-protocol';

const facilitator = 'https://x402.org/facilitator';
const abi = parseAbi([
  'event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce)',
  'function authorizationState(address authorizer, bytes32 nonce) external view returns (bool)',
]);
const domain = { name: 'USDC', version: '2', chainId: baseSepolia.id, verifyingContract: freightUsdc } as const;

export function freightConfig(env = process.env) {
  const key = env.GUILD_FREIGHT_PAYER_KEY;
  const recipient = env.GUILD_FREIGHT_RECIPIENT;
  try {
    if (!key || !isHex(key) || key.length !== 66 || !recipient) return null;
    const payer = privateKeyToAccount(key);
    const payTo = getAddress(recipient);
    return isAddressEqual(payer.address, payTo) || isAddressEqual(payTo, zeroAddress) ? null : { payer, payTo };
  } catch { return null; }
}

export function guildFreightConfig() {
  if (process.env.GUILD_FREIGHT_PAYER_KEY || process.env.GUILD_FREIGHT_RECIPIENT) return freightConfig();
  try { return freightConfig(parseEnv(readFileSync('.integration-lab/guild-freight.env', 'utf8'))); }
  catch { return null; }
}

export async function freightRead() {
  const client = createPublicClient({ chain: baseSepolia,
    transport: http(process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org', { timeout: 8_000, retryCount: 0 }) });
  const chain = await client.getChainId().catch(() => null);
  if (chain !== baseSepolia.id) throw new MarketError(chain === null ? 'Base Sepolia RPC is unavailable.' : 'Freight quotes require Base Sepolia.');
  return client;
}

type FreightRead = Awaited<ReturnType<typeof freightRead>>;

export async function freightBudget(client: FreightRead, address: Address) {
  const balance = await client.readContract({ address: freightUsdc, abi: erc20Abi, functionName: 'balanceOf', args: [address] });
  if (balance < BigInt(freightPrice)) throw new MarketError('The Guild freight budget needs 0.01 test USDC on Base Sepolia.');
}

function typedAuthorization(authorization: FreightAuthorization) {
  return { domain, types: freightPaymentTypes, primaryType: 'TransferWithAuthorization' as const,
    message: { ...authorization, value: BigInt(authorization.value), validAfter: BigInt(authorization.validAfter),
      validBefore: BigInt(authorization.validBefore) } };
}

export function signFreightAuthorization(config: NonNullable<ReturnType<typeof guildFreightConfig>>, authorization: FreightAuthorization) {
  if (authorization.from !== config.payer.address || authorization.to !== config.payTo || authorization.value !== freightPrice) {
    throw new MarketError('This freight authorization does not match the dedicated payer and recipient.');
  }
  return config.payer.signTypedData(typedAuthorization(authorization));
}

export async function validFreightSignature({ authorization, signature }: FreightPayment['payload']) {
  const valid = await verifyTypedData({ address: authorization.from, signature, ...typedAuthorization(authorization) }).catch(() => false);
  if (!valid) throw new MarketError('The freight payment signature is invalid.');
}

export function exactFreightReceipt(receipt: TransactionReceipt, authorization: FreightAuthorization) {
  const logs = receipt.logs.filter((entry) => isAddressEqual(entry.address, freightUsdc));
  return receipt.status === 'success' && parseEventLogs({ abi, eventName: 'AuthorizationUsed', logs }).some((entry) =>
    isAddressEqual(entry.args.authorizer, authorization.from) && entry.args.nonce === authorization.nonce)
    && parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs }).some((entry) =>
      isAddressEqual(entry.args.from, authorization.from) && isAddressEqual(entry.args.to, authorization.to)
      && entry.args.value === BigInt(authorization.value));
}

async function confirmFreight(client: FreightRead, hash: Hex, authorization: FreightAuthorization) {
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 16_000, retryCount: 0 }).catch(() => null);
  if (!receipt) throw new OperationPending('Base Sepolia is confirming the original freight payment.');
  if (!exactFreightReceipt(receipt, authorization)) throw new OperationPending('The Guild is checking the exact freight transfer.');
  return hash;
}

export async function recoverFreightPayment(client: FreightRead, authorization: FreightAuthorization, fromBlock: bigint) {
  const latest = await client.getBlock();
  if (latest.number < fromBlock) throw new OperationPending('The Base Sepolia node is catching up to the original freight quote.');
  // Base produces 2-second blocks. The signature fits within 180 seconds from the starting block.
  const toBlock = latest.number < fromBlock + 256n ? latest.number : fromBlock + 256n;
  const log = (await client.getLogs({ address: freightUsdc, event: abi[0],
    args: { authorizer: authorization.from, nonce: authorization.nonce }, fromBlock, toBlock }))[0];
  if (log?.transactionHash) return { hash: await confirmFreight(client, log.transactionHash, authorization), expired: false };
  if (latest.timestamp < BigInt(authorization.validBefore)) return { hash: null, expired: false };
  const safe = await client.getBlock({ blockTag: 'safe' });
  if (safe.timestamp < BigInt(authorization.validBefore)) return { hash: null, expired: false };
  const used = await client.readContract({ address: freightUsdc, abi, functionName: 'authorizationState',
    args: [authorization.from, authorization.nonce], blockNumber: safe.number });
  if (used) throw new OperationPending('The original freight authorization was used. The Guild is locating its transfer.');
  return { hash: null, expired: true };
}

async function facilitatorCall(path: 'verify' | 'settle', payment: FreightPayment) {
  try {
    const response = await fetch(`${facilitator}/${path}`, { method: 'POST', redirect: 'error',
      headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ x402Version: 2, paymentPayload: payment, paymentRequirements: payment.accepted }) });
    return await response.json() as { isValid?: boolean; success?: boolean; network?: string; transaction?: string };
  } catch { throw new OperationPending('The x402 facilitator is unavailable. Retry the original freight quote.'); }
}

export async function settleFreightPayment(client: FreightRead, payment: FreightPayment, fromBlock: bigint) {
  const { authorization } = payment.payload;
  const recovery = await recoverFreightPayment(client, authorization, fromBlock);
  if (recovery.hash || recovery.expired) return recovery;
  const verification = await facilitatorCall('verify', payment);
  if (verification.isValid !== true) throw new OperationPending('The facilitator is verifying the original freight authorization.');
  const settlement = await facilitatorCall('settle', payment);
  if (settlement.network !== freightNetwork || typeof settlement.transaction !== 'string' || !isHex(settlement.transaction)
    || settlement.transaction.length !== 66) throw new OperationPending('The x402 settlement is pending. Retry this same freight quote.');
  return { hash: await confirmFreight(client, settlement.transaction, authorization), expired: false };
}
