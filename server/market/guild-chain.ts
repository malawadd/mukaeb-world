import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { encodeFunctionData, erc20Abi, getAddress, keccak256, parseAbi, stringToHex, zeroAddress, zeroHash,
  type Address, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { normalize } from 'viem/ens';
import { sepolia } from 'viem/chains';
import type { GuildPurchaseScope, GuildRule } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import { ProviderFailure } from '../integrations/provider';
import { sepoliaReadContext } from '../integrations/signing/sepolia';
import { loadMarketDeployment } from './bank-config';
import { tokenApproval, walletCall, type MarketReadClient } from './bank-chain';

export const registrarAbi = parseAbi([
  'function buyLicense(bytes32 licenseId, uint8 pitch, bytes32 label, address agent, uint64 validUntil)',
  'function finalizeLicense(bytes32 licenseId, bytes32 ensProof)',
  'function refundLicense(bytes32 licenseId)',
  'function ownerLicense(address) view returns (bytes32)',
  'function pitchLicense(uint8) view returns (bytes32)',
  'function operator() view returns (address)',
  'function glass() view returns (address)',
  'function wind() view returns (address)',
  'event LicenseStarted(bytes32 indexed licenseId, address indexed owner, address indexed vault, uint8 pitch, bytes32 label, address agent, uint64 refundAfter, uint128 fee)',
  'event LicenseFinalized(bytes32 indexed licenseId, address indexed vault, bytes32 ensProof)',
  'event LicenseRefunded(bytes32 indexed licenseId, address indexed owner, uint128 fee)',
]);

export const vaultAbi = parseAbi([
  'function owner() view returns (address)',
  'function active() view returns (bool)',
  'function agent() view returns (address)',
  'function fund(address token, uint256 amount)',
  'function withdraw(address token, uint256 amount)',
  'function setPaused(bool paused)',
  'function paused() view returns (bool)',
  'function mandates(address) view returns (uint128 limit,uint64 deadline,uint64 revision)',
  'function itemLimits(address token,bytes32 item) view returns (uint96 priceCap)',
  'function configureShop((address token,uint128 limit,uint64 deadline,bytes32[] items,uint96[] priceCaps)[] policies,bool nextPaused)',
  'function availableBalance(address token) view returns (uint256)',
  'function availableAllowance(address token) view returns (uint256)',
  'function spent(address token) view returns (uint256)',
  'function reserveBid(bytes32 bidId,bytes32 item,address token,uint32 quantity,uint96 unitPrice,uint64 expiresAt)',
  'function fillBid(bytes32 bidId,bytes32 fillId,address seller,uint32 quantity)',
  'function cancelBid(bytes32 bidId)',
  'event MandateChanged(address indexed token,uint128 limit,uint64 deadline,uint64 revision)',
  'event ItemLimitChanged(address indexed token,bytes32 indexed item,uint96 priceCap)',
  'event PauseChanged(bool paused)',
]);

export const onchainId = (value: string) => keccak256(stringToHex(value));
export const townUnits = (value: number) => BigInt(value) * 1_000_000n;
export const wholeCoins = (value: bigint) => Number(value) / 1_000_000;
export const tokenFor = (tokens: { wind: Address; glass: Address }, coin: MarketCoin) => coin === 'WIND' ? tokens.wind : tokens.glass;

export function guildAgent(id: string) {
  const master = process.env.MARKET_GUILD_AGENT_SECRET;
  if (!master || !/^[a-f0-9]{64}$/i.test(master)) throw new ProviderFailure('Configure the Guild agent signing seed.');
  const key = createHmac('sha256', Buffer.from(master, 'hex')).update(`mukaeb:sepolia:guild:${id}`).digest('hex');
  return privateKeyToAccount(`0x${key}`);
}

export function guildChainConfig() {
  try {
    const manifest = process.env.MARKET_GUILD_REGISTRAR ? null : JSON.parse(readFileSync(
      process.env.MARKET_GUILD_DEPLOYMENT_FILE || '.integration-lab/traders-guild.json', 'utf8')) as { registrar: string; chainId: number };
    if (manifest && manifest.chainId !== sepolia.id) return null;
    const registrar = getAddress(process.env.MARKET_GUILD_REGISTRAR || manifest?.registrar || zeroAddress);
    const parent = normalize(process.env.MARKET_GUILD_ENS_PARENT || process.env.ENS_LAB_PARENT || '');
    if (registrar === zeroAddress || !parent.endsWith('.eth') || parent.length > 145) return null;
    guildAgent('configuration-check');
    return { registrar, parent };
  } catch { return null; }
}

export async function guildChain() {
  const config = guildChainConfig();
  if (!config) throw new ProviderFailure('The Guild registrar, ENS parent, and clerk signer are awaiting Sepolia setup.');
  const { publicClient } = await sepoliaReadContext();
  const market = loadMarketDeployment();
  const [glass, wind, operator] = await Promise.all([
    publicClient.readContract({ address: config.registrar, abi: registrarAbi, functionName: 'glass' }),
    publicClient.readContract({ address: config.registrar, abi: registrarAbi, functionName: 'wind' }),
    publicClient.readContract({ address: config.registrar, abi: registrarAbi, functionName: 'operator' }),
  ]).catch(() => { throw new ProviderFailure('The Guild registrar did not resolve on Sepolia.'); });
  if (glass !== market.tokens.glass || wind !== market.tokens.wind || operator === zeroAddress) {
    throw new ProviderFailure('The Guild registrar currency configuration does not match the Exchange.');
  }
  return { ...config, publicClient, market, operator, chain: sepolia };
}

export async function licenseCalls(chain: Awaited<ReturnType<typeof guildChain>>, owner: Address,
  license: { id: string; shopId: string; pitch: number; slug: string; expiresAt: number }) {
  const address = getAddress(owner);
  const licenseId = onchainId(license.id);
  const [owned, pitch, allowance] = await Promise.all([
    chain.publicClient.readContract({ address: chain.registrar, abi: registrarAbi, functionName: 'ownerLicense', args: [address] }),
    chain.publicClient.readContract({ address: chain.registrar, abi: registrarAbi, functionName: 'pitchLicense', args: [license.pitch] }),
    chain.publicClient.readContract({ address: chain.market.tokens.glass, abi: erc20Abi, functionName: 'allowance', args: [address, chain.registrar] }),
  ]);
  if ((owned !== zeroHash && owned !== licenseId) || (pitch !== zeroHash && pitch !== licenseId)) {
    throw new ProviderFailure('The wallet or pitch already has a license on Sepolia.', 'denied');
  }
  if (owned === licenseId) return [];
  const agent = guildAgent(license.shopId).address;
  const fee = townUnits(10);
  const calls = allowance >= fee ? [] : [tokenApproval(chain.market.tokens.glass, chain.registrar, fee, 'Approve 10 GLASS license')];
  calls.push(walletCall(chain.registrar, encodeFunctionData({ abi: registrarAbi, functionName: 'buyLicense',
    args: [licenseId, license.pitch, onchainId(license.slug), agent, BigInt(Math.floor(license.expiresAt / 1_000))] }),
  'Escrow the Guild license fee'));
  return calls;
}

export function vaultPolicy(token: Address, coin: MarketCoin, limit: bigint, deadline: bigint, rules: (GuildRule | GuildPurchaseScope)[]) {
  const bids = rules.filter((rule) => rule.coin === coin && (!('side' in rule) || rule.side === 'bid'));
  return { token, limit, deadline, items: bids.map((rule) => onchainId(rule.item)),
    priceCaps: bids.map((rule) => townUnits('maxUnitPrice' in rule ? rule.maxUnitPrice : rule.price)) };
}

export async function vaultFunds(client: MarketReadClient, vault: Address, tokens: { wind: Address; glass: Address }, minimumBlock = 0n) {
  const head = await client.getBlockNumber({ cacheTime: 0 });
  const block = head > minimumBlock ? head : minimumBlock;
  const [wind, glass] = await Promise.all([tokens.wind, tokens.glass].map((address) =>
    client.readContract({ address, abi: erc20Abi, functionName: 'balanceOf', args: [vault], blockNumber: block })));
  return { funds: { WIND: wind, GLASS: glass }, block };
}
