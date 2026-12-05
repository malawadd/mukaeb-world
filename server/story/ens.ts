import {
  createPublicClient, createWalletClient, encodeFunctionData, getAddress, http, isAddressEqual,
  keccak256, parseAbi, parseTransaction, recoverTransactionAddress, TransactionReceiptNotFoundError, toHex, type Address, type Hex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { normalize, packetToBytes } from 'viem/ens';
import { StorySealNameConflict, type SealDriver, type StorySealJob } from './types';

export const storySealKey = 'mukaeb.seal';
const resolverAbi = parseAbi([
  'function roles(uint256 resource, address account) view returns (uint256)',
  'function setText(bytes name, string key, string value)',
]);
const maximumGas = 800_000n;
const sealRole = 1n << 4n;
const sealResource = BigInt(keccak256(toHex(storySealKey)));

type Config = {
  network: 'sepolia';
  parent: string;
  resolver: Address;
  signer: Hex;
  rpcUrl: string;
  maxFeePerGas: bigint;
};

export async function makeEnsDriver(config: Config): Promise<SealDriver> {
  const chain = sepolia;
  const account = privateKeyToAccount(config.signer);
  const parent = normalize(config.parent);
  const resolver = getAddress(config.resolver);
  const transport = http(config.rpcUrl, { timeout: 9_000, retryCount: 0 });
  const publicClient = createPublicClient({ chain, ccipRead: false, transport });
  const wallet = createWalletClient({ chain, account, transport });
  const issuerKey = `${chain.id}:${account.address.toLowerCase()}`;
  const confirmations = 2n;
  if (await publicClient.getChainId() !== chain.id) throw new Error('The ENS RPC chain differs from the story configuration.');

  async function assertResolver(blockNumber?: bigint) {
    const active = await publicClient.getEnsResolver({ name: parent, blockNumber });
    if (!isAddressEqual(active, resolver)) throw new Error('The active ENS resolver differs from the configured issuer resolver.');
  }

  async function assertNameResolver(fullName: string, blockNumber?: bigint) {
    await assertResolver(blockNumber);
    const active = await publicClient.getEnsResolver({ name: fullName, blockNumber });
    if (!isAddressEqual(active, resolver)) throw new StorySealNameConflict('A different resolver serves this name.');
  }

  async function assertScopedSigner() {
    const roles = (resource: bigint) => publicClient.readContract({ address: resolver, abi: resolverAbi,
      functionName: 'roles', args: [resource, account.address] });
    const [rootRoles, keyRoles] = await Promise.all([roles(0n), roles(sealResource)]);
    if (rootRoles !== 0n || keyRoles !== sealRole) throw new Error('The story ENS signer needs the dedicated seal text grant.');
  }

  function sealArgs(job: StorySealJob) {
    return [toHex(packetToBytes(job.fullName)), storySealKey, job.publicSeal] as const;
  }

  await assertResolver();
  await assertScopedSigner();
  return {
    network: config.network,
    parent,
    issuerKey,
    async read(job, blockNumber) {
      const block = blockNumber ?? await publicClient.getBlockNumber();
      await assertNameResolver(job.fullName, block);
      return publicClient.getEnsText({ name: job.fullName, key: storySealKey, blockNumber: block, strict: true });
    },
    async prepare(job) {
      await assertNameResolver(job.fullName);
      await assertScopedSigner();
      const args = sealArgs(job);
      await publicClient.simulateContract({ address: resolver, abi: resolverAbi, functionName: 'setText', args, account: account.address });
      const data = encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args });
      const prepared = await wallet.prepareTransactionRequest({ to: resolver, data, value: 0n, type: 'eip1559' });
      if (prepared.nonce === undefined || !prepared.gas || !prepared.maxFeePerGas || prepared.gas > maximumGas
        || prepared.maxFeePerGas > config.maxFeePerGas) throw new Error('The story ENS fee cap rejected this request.');
      const serialized = await account.signTransaction({ type: 'eip1559', chainId: chain.id, to: resolver, data, value: 0n,
        nonce: prepared.nonce, gas: prepared.gas, maxFeePerGas: prepared.maxFeePerGas, maxPriorityFeePerGas: prepared.maxPriorityFeePerGas });
      return { hash: keccak256(serialized), nonce: prepared.nonce, serialized };
    },
    async publish(transaction, job) {
      if (!transaction.serialized.startsWith('0x02')) throw new Error('The journaled ENS transaction is not EIP-1559.');
      const serializedTransaction = transaction.serialized as `0x02${string}`;
      const parsed = parseTransaction(serializedTransaction);
      const expectedData = encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: sealArgs(job) });
      if (parsed.type !== 'eip1559' || parsed.chainId !== chain.id || !parsed.to || !isAddressEqual(parsed.to, resolver)
        || parsed.nonce !== transaction.nonce || keccak256(transaction.serialized) !== transaction.hash || parsed.data !== expectedData
        || parsed.value !== undefined && parsed.value !== 0n || !parsed.gas || parsed.gas > maximumGas
        || !parsed.maxFeePerGas || parsed.maxFeePerGas > config.maxFeePerGas
        || !isAddressEqual(await recoverTransactionAddress({ serializedTransaction }), account.address)) {
        throw new Error('The journaled ENS transaction is incompatible with this issuer.');
      }
      await assertNameResolver(job.fullName);
      await assertScopedSigner();
      const published = await wallet.sendRawTransaction({ serializedTransaction });
      if (published !== transaction.hash) throw new Error('The ENS RPC returned an unexpected hash.');
    },
    async receipt(hash) {
      try {
        const receipt = await publicClient.getTransactionReceipt({ hash });
        const blockNumber = receipt.blockNumber;
        const waiting = confirmations > 1n && await publicClient.getBlockNumber() + 1n < blockNumber + confirmations;
        return { status: waiting ? 'confirming' : receipt.status, blockNumber };
      } catch (error) {
        if (error instanceof TransactionReceiptNotFoundError) return null;
        throw error;
      }
    },
    async confirmedBlock() {
      const head = await publicClient.getBlockNumber();
      return head >= confirmations ? head + 1n - confirmations : 0n;
    },
    minedNonce: (blockNumber) => publicClient.getTransactionCount({ address: account.address, blockNumber }),
  };
}
