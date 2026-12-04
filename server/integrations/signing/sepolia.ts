import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createPublicClient, createWalletClient, http, keccak256, type Address, type Hex } from 'viem';
import { mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import type { Receipt } from '../../../src/integrations/contracts';
import { OperationPending, ProviderFailure, type ProviderContext } from '../provider';

const rpcUrl = () => process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';

export function hasSigningSecret(key = 'WALLET_SECRET') {
  return secret(key) !== undefined;
}

function repositoryWallet() {
  try { return parseEnv(readFileSync('.env.local', 'utf8')).WALLET_SECRET; }
  catch { return undefined; }
}

function secret(key: string) {
  const value = (process.env[key] ?? (key === 'WALLET_SECRET' ? repositoryWallet() : undefined))?.trim();
  if (!value) return undefined;
  if (/^(0x)?[0-9a-f]{64}$/i.test(value)) return { kind: 'private' as const, value: (value.startsWith('0x') ? value : `0x${value}`) as Hex };
  const words = value.split(/\s+/);
  if ([12, 15, 18, 21, 24].includes(words.length) && words.every((word) => /^[a-z]+$/.test(word))) {
    return { kind: 'mnemonic' as const, value: words.join(' ') };
  }
}

export async function sepoliaReadContext() {
  const publicClient = createPublicClient({ chain: sepolia, ccipRead: false, transport: http(rpcUrl(), { timeout: 9_000, retryCount: 0 }) });
  try {
    if (await publicClient.getChainId() !== sepolia.id) throw new ProviderFailure('The configured RPC is not Ethereum Sepolia.');
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new ProviderFailure('The Sepolia RPC is unavailable.');
  }
  return { publicClient };
}

export async function sepoliaContext(key = 'WALLET_SECRET') {
  const input = secret(key);
  if (!input) throw new ProviderFailure(`Configure a dedicated Sepolia signer in ${key}.`);
  let account;
  try { account = input.kind === 'private' ? privateKeyToAccount(input.value) : mnemonicToAccount(input.value); }
  catch { throw new ProviderFailure(`The dedicated Sepolia signer in ${key} is invalid.`); }
  const { publicClient } = await sepoliaReadContext();
  const walletClient = createWalletClient({ chain: sepolia, account, transport: http(rpcUrl(), { timeout: 9_000, retryCount: 0 }) });
  return { publicClient, walletClient, account };
}

export type SepoliaSigner = Awaited<ReturnType<typeof sepoliaContext>>;
type Transaction = { to?: Address; data: Hex; value?: bigint; gas?: bigint; maximumGas?: bigint };
function evidence(hash: Hex): Receipt {
  return { kind: 'transaction', reference: hash, url: `https://sepolia.etherscan.io/tx/${hash}` };
}

export async function sepoliaTransaction(context: ProviderContext, signer: SepoliaSigner, key: string, tx: Transaction) {
  const { publicClient, walletClient, account } = signer;
  const started = context.stepState(key);
  let hash = context.stepState(`${key}:hash`)?.receipt?.reference as Hex | undefined;
  if (!started) {
    const { maximumGas = 1_800_000n, ...transaction } = tx;
    if ((tx.value ?? 0n) > 20_000_000_000_000_000n) throw new ProviderFailure('The Sepolia value cap rejected this action.');
    let serialized: Hex;
    try {
      const prepared = await walletClient.prepareTransactionRequest({ ...transaction, type: 'eip1559' });
      const gasPrice = prepared.maxFeePerGas ?? 0n;
      if (!prepared.gas || prepared.gas > maximumGas || gasPrice > 25_000_000_000n
        || prepared.gas * gasPrice > 60_000_000_000_000_000n) throw new ProviderFailure('The Sepolia fee cap rejected this action.');
      serialized = await account.signTransaction({
        type: 'eip1559', chainId: sepolia.id, to: tx.to, data: tx.data, value: tx.value, gas: prepared.gas,
        nonce: prepared.nonce, maxFeePerGas: prepared.maxFeePerGas, maxPriorityFeePerGas: prepared.maxPriorityFeePerGas,
      });
    } catch (error) {
      if (error instanceof ProviderFailure) throw error;
      throw new ProviderFailure('Sepolia could not prepare this action. Check test funds, allowance, and contract configuration.');
    }
    const reference = keccak256(serialized);
    if (hash && hash !== reference) throw new ProviderFailure('The prepared Sepolia quote changed before broadcast. Prepare a fresh action.');
    hash = reference;
    // No transaction is sent before its signed hash is recorded. A crash in the send step is reconciled by this hash.
    await context.step(`${key}:hash`, async () => ({ kind: 'read', reference }));
    await context.step(key, async () => {
      const sent = await walletClient.sendRawTransaction({ serializedTransaction: serialized as Parameters<typeof walletClient.sendRawTransaction>[0]['serializedTransaction'] });
      if (sent !== reference) throw new Error('Unexpected Sepolia transaction hash.');
      return evidence(sent);
    });
  }
  if (!hash) throw new OperationPending('The Sepolia transaction hash is unavailable for safe reconciliation.');

  try {
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 28_000, retryCount: 0 });
    const proof = evidence(hash);
    context.reconcileStep(key, proof);
    if (receipt.status !== 'success') throw new ProviderFailure('The transaction reverted on Sepolia.', 'failed');
    return { receipt, evidence: proof };
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new OperationPending('Sepolia is still confirming this transaction. Check its receipt before retrying.');
  }
}
