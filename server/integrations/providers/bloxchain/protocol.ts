import { createRequire } from 'node:module';
import {
  assertInnerSuccess, assertNetworkIsOfficial, basicFactorySendGasLimit, getOfficialAddress,
  getOfficialBasicMint, GuardController, MetaTransactionSigner, metaTxDeadlineFor, resolveOfficialNetwork,
  TxAction, type OfficialAddressesFile,
} from '@bloxchain/sdk';
import { basicAccountAbi } from '@bloxchain/sdk/abi';
import { encodeFunctionData, getAddress, isAddress, parseAbi, type Address, type Hex, type TransactionReceipt } from 'viem';
import { sepolia } from 'viem/chains';
import { ProviderFailure } from '../../provider';
import { hasSigningSecret, sepoliaContext } from '../../signing/sepolia';

const require = createRequire(import.meta.url);
const official = require('@bloxchain/contracts/official-deployed-addresses.json') as OfficialAddressesFile;
export const network = resolveOfficialNetwork(official, sepolia.id);
assertNetworkIsOfficial(network);
export const basicMint = getOfficialBasicMint(network);
export const basicMintGas = basicFactorySendGasLimit(network);
export const guardDefinitions = getOfficialAddress(network, 'GuardControllerDefinitions');
export const roleDefinitions = getOfficialAddress(network, 'RuntimeRBACDefinitions');

export const vaultAbi = parseAbi([
  'constructor(address account, address authorizedRequester)',
  'function governedAccount() view returns (address)',
  'function requester() view returns (address)',
  'function opened(bytes32 operation) view returns (bool)',
  'function requestDigest(bytes32 operation) view returns (bytes32)',
  'function open(bytes32 operation, bytes signature)',
  'event VaultOpened(bytes32 indexed operation)',
]);
export const roleKeys = { reviewer: 'BLOXCHAIN_REVIEWER_SECRET', executor: 'BLOXCHAIN_EXECUTOR_SECRET' };
export const hasRoleKeys = () => hasSigningSecret() && Object.values(roleKeys).every(hasSigningSecret);

export function configuredAddress(key: string): Address | undefined {
  const address = process.env[key];
  return address && isAddress(address) ? getAddress(address) : undefined;
}

export async function readActors() {
  const requester = await sepoliaContext();
  const reviewer = await sepoliaContext(roleKeys.reviewer);
  const executor = await sepoliaContext(roleKeys.executor);
  if (new Set([requester, reviewer, executor].map((entry) => entry.account.address.toLowerCase())).size !== 3) {
    throw new ProviderFailure('Configure three distinct Sepolia accounts for the requester, reviewer, and executor.');
  }
  return { requester, reviewer, executor };
}
export type Actors = Awaited<ReturnType<typeof readActors>>;

const ownerAbi = parseAbi(['function owner() view returns (address)', 'function getBroadcasters() view returns (address[])']);
const factoryAbi = parseAbi(['function isClone(address cloneAddress) view returns (bool)']);
export async function verifyAccount(actors: Actors, address: Address, blockNumber?: bigint) {
  const reader = actors.reviewer.publicClient;
  const [officialClone, owner, broadcaster] = await Promise.all([
    reader.readContract({ address: basicMint.factory, abi: factoryAbi, functionName: 'isClone', args: [address], blockNumber }),
    reader.readContract({ address, abi: ownerAbi, functionName: 'owner', blockNumber }),
    reader.readContract({ address, abi: ownerAbi, functionName: 'getBroadcasters', account: actors.reviewer.account.address, blockNumber }),
  ]);
  if (!officialClone || owner.toLowerCase() !== actors.reviewer.account.address.toLowerCase()
    || !broadcaster.some((candidate) => candidate.toLowerCase() === actors.executor.account.address.toLowerCase())) {
    throw new ProviderFailure('The configured vault account is not the official clone for these reviewer and executor roles.');
  }
}

export type MetaCall = { method: 'guardConfigBatchRequestAndApprove' | 'roleConfigBatchRequestAndApprove' | 'requestAndApproveExecution';
  handler: Hex; operation: Hex; selector: Hex; target: Address; gas: bigint; params: Hex; proposer?: Address };

export async function metaCalldata(actors: Actors, account: Address, call: MetaCall) {
  const { publicClient, walletClient } = actors.reviewer;
  const guard = new GuardController(publicClient, walletClient, account, sepolia);
  const signature = new MetaTransactionSigner(publicClient, walletClient, account, sepolia);
  const deadline = await metaTxDeadlineFor(publicClient, 600n);
  const parameters = await guard.createMetaTxParams(account, call.handler, TxAction.SIGN_META_REQUEST_AND_APPROVE,
    deadline, 25_000_000_000n, actors.reviewer.account.address);
  const unsigned = await guard.generateUnsignedMetaTransactionForNew(call.proposer ?? actors.reviewer.account.address,
    call.target, 0n, call.gas, call.operation, call.selector, call.params, parameters);
  const signed = await signature.signMetaTransactionWithWallet(unsigned);
  return encodeFunctionData({ abi: basicAccountAbi, functionName: call.method, args: [signed] });
}

export function verifyInner(receipt: TransactionReceipt, address: Address) {
  try {
    if (!assertInnerSuccess(receipt, { address }).some((outcome) => outcome.statusName === 'COMPLETED')) {
      throw new Error('Missing inner completion event.');
    }
  } catch {
    throw new ProviderFailure('The transaction mined, but the governed operation did not complete.', 'failed');
  }
}
