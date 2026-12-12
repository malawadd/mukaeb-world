import { createWalletClient, getAddress, http, parseAbi, parseEventLogs, type Address } from 'viem';
import { sepolia } from 'viem/chains';
import { pitchesPerWard } from '../../src/market/guildPitches';
import { isMarketSpecialist } from '../../src/market/marketSpecialists';
import { ProviderFailure, type ProviderContext } from '../integrations/provider';
import { sepoliaContext, sepoliaTransaction, type SepoliaSigner } from '../integrations/signing/sepolia';
import type { OperationStore } from '../integrations/store';
import { guildNpcOwner, type GuildOrderState, type GuildShopState } from './guild-book';
import { guildAgent, guildChain, onchainId, tokenFor, townUnits, vaultAbi } from './guild-chain';
import { guildBackground } from './guild-operations';

export const bidAbi = parseAbi([
  'function registrar() view returns (address)',
  'function settlementOperator() view returns (address)',
  'function active() view returns (bool)',
  'function mandates(address) view returns (uint128 limit,uint64 deadline,uint64 revision)',
  'function bids(bytes32) view returns (bytes32 item,address token,uint32 remaining,uint64 expiresAt,uint96 unitPrice)',
  'function paid(bytes32) view returns (bool)',
  'event BidFunded(bytes32 indexed bidId, bytes32 indexed item, address indexed token, uint32 quantity, uint96 unitPrice, uint64 expiresAt, uint256 amount)',
  'event BidFilled(bytes32 indexed bidId, bytes32 indexed fillId, address indexed seller, address token, uint32 quantity, uint256 amount, uint32 remaining)',
  'event BidReleased(bytes32 indexed bidId, address indexed token, uint32 quantity, uint256 amount)',
]);

export type Chain = Awaited<ReturnType<typeof guildChain>>;
type ChainReceipt = Awaited<ReturnType<Chain['publicClient']['getTransactionReceipt']>>;

export async function verifiedVault(chain: Chain, shop: GuildShopState) {
  const vault = shop.vault;
  if (!vault) throw new ProviderFailure('This stall has no verified payment vault.', 'denied');
  const { publicClient } = chain;
  const call = { address: vault, abi: bidAbi } as const;
  const [registrar, operator, active, owner] = await Promise.all([
    publicClient.readContract({ ...call, functionName: 'registrar' }),
    publicClient.readContract({ ...call, functionName: 'settlementOperator' }),
    publicClient.readContract({ ...call, functionName: 'active' }),
    publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'owner' }),
  ]);
  const operatorShop = shop.id === 'glasswind' && shop.owner === guildNpcOwner
    || (shop.id === 'windscar' || isMarketSpecialist(shop.id)) && shop.owner === `guild:${shop.id}`;
  if (operatorShop && !shop.signer) throw new ProviderFailure('The Guild has not registered this shop’s clerk.', 'denied');
  const shopRegistrar = shop.pitch !== null && shop.pitch > pitchesPerWard && chain.wardRegistrar ? chain.wardRegistrar : chain.baseRegistrar;
  const issuer = operatorShop ? chain.operator : shopRegistrar;
  const controller = operatorShop ? chain.operator : getAddress(shop.owner);
  if (registrar !== issuer || operator !== chain.operator || !active || owner !== controller) {
    throw new ProviderFailure('The vault is outside the configured Guild registrar or ownership policy.', 'denied');
  }
  return vault;
}

export async function bidAgent(chain: Chain, shop: GuildShopState, vault: Address): Promise<SepoliaSigner> {
  const account = guildAgent(shop.id);
  const agent = await chain.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' });
  if (agent !== account.address || shop.signer !== account.address) throw new ProviderFailure('The shop clerk’s signing authority changed.', 'denied');
  const rpc = process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
  const walletClient = createWalletClient({ account, chain: sepolia, transport: http(rpc, { timeout: 9_000, retryCount: 0 }) });
  return { account, walletClient, publicClient: chain.publicClient };
}

export async function bidOperator(chain: Chain) {
  const signer = await sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET');
  if (signer.account.address !== chain.operator) throw new ProviderFailure('Configure the authorized Guild settlement operator.');
  return signer;
}

export function guildSignerTransaction(journal: OperationStore, context: ProviderContext, signer: SepoliaSigner,
  step: string, transaction: Parameters<typeof sepoliaTransaction>[3]) {
  // Two different orders may share a clerk or operator. Lease the signer while preparing and reconciling its nonce.
  return guildBackground(journal, `signer:${signer.account.address.toLowerCase()}`,
    () => sepoliaTransaction(context, signer, step, transaction));
}

export function bidTerms(chain: Chain, order: GuildOrderState) {
  return { bidId: onchainId(order.id), token: tokenFor(chain.market.tokens, order.coin), item: onchainId(order.item),
    price: townUnits(order.price), expiresAt: BigInt(Math.floor(order.expiresAt / 1_000)) };
}

export function verifyBidFunded(receipt: ChainReceipt, vault: Address, terms: ReturnType<typeof bidTerms>, quantity: number) {
  const event = parseEventLogs({ abi: bidAbi, eventName: 'BidFunded', strict: true, logs: receipt.logs })
    .find(({ address, args }) => getAddress(address) === getAddress(vault) && args.bidId === terms.bidId && args.item === terms.item
      && args.token === terms.token && args.quantity === quantity && args.unitPrice === terms.price
      && args.expiresAt === terms.expiresAt && args.amount === terms.price * BigInt(quantity));
  if (!event) throw new ProviderFailure('The receipt did not reserve the exact bid terms.', 'denied');
}

export function verifyBidFilled(receipt: ChainReceipt, vault: Address, terms: ReturnType<typeof bidTerms>,
  id: string, seller: Address, quantity: number, originalQuantity: number) {
  const event = parseEventLogs({ abi: bidAbi, eventName: 'BidFilled', strict: true, logs: receipt.logs })
    .find(({ address, args }) => getAddress(address) === getAddress(vault) && args.bidId === terms.bidId && args.fillId === onchainId(id)
      && args.seller === getAddress(seller) && args.token === terms.token && args.quantity === quantity
      && args.amount === terms.price * BigInt(quantity) && args.remaining + quantity <= originalQuantity);
  if (!event) throw new ProviderFailure('The receipt did not pay the exact goods delivery.', 'denied');
}

export function verifyBidReleased(receipt: ChainReceipt, vault: Address, terms: ReturnType<typeof bidTerms>, originalQuantity: number) {
  const event = parseEventLogs({ abi: bidAbi, eventName: 'BidReleased', strict: true, logs: receipt.logs })
    .find(({ address, args }) => getAddress(address) === getAddress(vault) && args.bidId === terms.bidId && args.token === terms.token
      && args.quantity > 0 && args.quantity <= originalQuantity && args.amount === terms.price * BigInt(args.quantity));
  if (!event) throw new ProviderFailure('The receipt did not release this bid’s remaining funds.', 'denied');
}
