import { encodeFunctionData, erc20Abi, keccak256, parseEventLogs } from 'viem';
import { sepolia } from 'viem/chains';
import { marketDefinition, type MarketHex } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import { sepoliaContext, sepoliaReadContext } from '../integrations/signing/sepolia';
import { receiptFrom, walletAddress } from './bank-chain';
import { checkoutAbi } from './bank-abi';
import { loadMarketDeployment } from './bank-config';
import { unit } from './book';

const amount = BigInt(marketDefinition.credit.amount * unit);
const maximumGas = 250_000n;
const maximumFee = 2_500_000_000_000_000n; // 0.0025 Sepolia ETH

type CreditGasQuote = { gas?: bigint; maxFeePerGas?: bigint; maxPriorityFeePerGas?: bigint };

export function creditFeePlan(quote: CreditGasQuote, nativeBalance: bigint) {
  const { gas: estimate, maxFeePerGas, maxPriorityFeePerGas } = quote;
  if (!estimate || estimate < 0n || estimate > maximumGas) {
    throw new ProviderFailure('Sepolia could not estimate the Mint transfer within its gas-unit limit.');
  }
  if (!maxFeePerGas || maxFeePerGas < 0n || maxPriorityFeePerGas === undefined
    || maxPriorityFeePerGas < 0n || maxPriorityFeePerGas > maxFeePerGas) {
    throw new ProviderFailure('Sepolia did not quote a usable fee for the Mint transfer. Try again.');
  }
  const estimatedFee = estimate * maxFeePerGas;
  if (estimatedFee > maximumFee) {
    throw new ProviderFailure('Sepolia fees currently exceed the Mint’s 0.0025 test ETH budget. Try again when fees drop.');
  }
  if (estimatedFee > nativeBalance) {
    throw new ProviderFailure('The Mint needs more Sepolia ETH to cover the current transfer fee.');
  }
  const spendable = nativeBalance < maximumFee ? nativeBalance : maximumFee;
  const affordableGas = spendable / maxFeePerGas;
  const gasLimit = affordableGas < maximumGas ? affordableGas : maximumGas;
  // A recipient may empty their WIND balance after estimation, making the next transfer cost more gas.
  const padded = estimate + 20_000n;
  const gas = padded < gasLimit ? padded : gasLimit;
  return { gas, maxFeePerGas, maxPriorityFeePerGas };
}

export type CreditTransaction = {
  from: MarketHex;
  to: MarketHex;
  token: MarketHex;
  hash: MarketHex;
  serialized: MarketHex;
};

async function fundedSigner() {
  const dedicated = Boolean(process.env.MARKET_FAUCET_KEY?.trim());
  const key = dedicated ? 'MARKET_FAUCET_KEY' : process.env.MARKET_DEPLOYER_KEY ? 'MARKET_DEPLOYER_KEY' : 'WALLET_SECRET';
  const market = loadMarketDeployment();
  const signer = await sepoliaContext(key);
  const { publicClient, account } = signer;
  if (!dedicated && account.address !== market.treasury) {
    throw new ProviderFailure('The town needs a funded credit-stall signer.');
  }
  const token = market.tokens.wind;
  const [wind, reserves, nativeBalance] = await Promise.all([
    publicClient.readContract({ address: market.checkout, abi: checkoutAbi, functionName: 'wind' }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [account.address] }),
    publicClient.getBalance({ address: account.address }),
  ]);
  if (wind !== token) throw new ProviderFailure('The credit stall’s Windscar token does not match checkout.');
  if (reserves < amount || nativeBalance === 0n) {
    throw new ProviderFailure('The credit stall needs more Windscar Marks or Sepolia gas.');
  }
  return { ...signer, token, nativeBalance };
}

export async function creditReadiness() {
  try {
    await fundedSigner();
    return { available: true };
  } catch (error) {
    return { available: false, reason: error instanceof ProviderFailure ? error.message : 'The credit stall could not check its Sepolia reserves.' };
  }
}

export async function prepareCredit(owner: MarketHex): Promise<CreditTransaction> {
  const to = walletAddress(owner);
  const { walletClient, account, token, nativeBalance } = await fundedSigner();
  if (account.address === to) throw new ProviderFailure('Use a player wallet to collect the town’s test credit.', 'denied');
  const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, amount] });
  const prepared = await walletClient.prepareTransactionRequest({ to: token, data, value: 0n, type: 'eip1559' });
  if (prepared.nonce === undefined) throw new ProviderFailure('Sepolia did not return a nonce for the Mint transfer. Try again.');
  const fees = creditFeePlan(prepared, nativeBalance);
  const serialized = await account.signTransaction({ type: 'eip1559', chainId: sepolia.id, to: token, data, value: 0n,
    nonce: prepared.nonce, ...fees });
  return { from: account.address, to, token, hash: keccak256(serialized), serialized };
}

export async function confirmCredit(credit: CreditTransaction) {
  const { publicClient } = await sepoliaReadContext();
  const { hash, from, to, token, serialized } = credit;
  const mined = await publicClient.getTransactionReceipt({ hash }).catch(() => null);
  if (!mined) {
    // A retry resends only the committed signed transaction with its original nonce and hash.
    await publicClient.request({ method: 'eth_sendRawTransaction', params: [serialized] }).catch(() => undefined);
    await publicClient.waitForTransactionReceipt({ hash, timeout: 16_000, checkReplacement: false }).catch(() => {
      throw new OperationPending('Sepolia is confirming your handout. Check the same credit request in a moment.');
    });
  }
  const { receipt, transaction, url } = await receiptFrom(publicClient, hash, from, token);
  const expected = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, amount] });
  if (transaction.input !== expected || !parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs, strict: true })
    .some(({ address, args }) => address.toLowerCase() === token.toLowerCase()
      && args.from === from && args.to === to && args.value === amount)) {
    throw new ProviderFailure('Sepolia did not confirm the expected Windscar handout.', 'failed');
  }
  return { reference: hash, url, blockNumber: receipt.blockNumber };
}
