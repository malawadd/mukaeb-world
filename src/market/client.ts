import { stringToHex } from 'viem';
import type { MarketCommand, MarketHex, MarketMode, MarketResponse, MarketTransaction } from './protocol';

type WalletProvider = { request(input: { method: string; params?: readonly unknown[] }): Promise<unknown> };
const chain = '0xaa36a7';

function walletProvider() {
  const wallet = (window as Window & { ethereum?: WalletProvider }).ethereum;
  if (!wallet) throw Error('Open this market in a browser with an Ethereum wallet.');
  return wallet;
}

export async function marketAction(mode: MarketMode, command: MarketCommand, signal?: AbortSignal): Promise<MarketResponse> {
  const reply = await fetch('/api/market', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, command }), signal,
  }).catch(() => null);
  if (!reply || reply.status === 404 || reply.status >= 500 || !reply.headers.get('content-type')?.includes('application/json')) {
    throw Error('The market server is unavailable. Open the preview started by npm run dev:lab.');
  }
  const body: (Partial<MarketResponse> & { error?: unknown }) | null = await reply.json().catch(() => null);
  if (!reply.ok) throw Error(typeof body?.error === 'string' ? body.error : 'The market did not accept the action.');
  if (body?.state?.mode !== mode) throw Error('The market server returned an unexpected response.');
  return body as MarketResponse;
}

export async function connectMarketWallet() {
  const wallet = walletProvider();
  const accounts = await wallet.request({ method: 'eth_requestAccounts' });
  const address = Array.isArray(accounts) ? accounts[0] : null;
  if (typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address)) throw Error('Choose a wallet account first.');
  if (await wallet.request({ method: 'eth_chainId' }) !== chain) {
    await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: chain }] });
  }
  await requireWallet(wallet, address);
  const { challenge } = await marketAction('testnet', { type: 'challenge', address: address as MarketHex });
  if (!challenge) throw Error('The market could not start wallet sign-in.');
  const signature = await wallet.request({ method: 'personal_sign', params: [stringToHex(challenge.message), address] });
  if (typeof signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(signature)) throw Error('The wallet did not return a valid signature.');
  return marketAction('testnet', { type: 'authenticate', challengeId: challenge.id, signature: signature as MarketHex });
}

async function requireWallet(wallet: WalletProvider, account: string) {
  if (await wallet.request({ method: 'eth_chainId' }) !== chain) throw Error('Switch the wallet to Ethereum Sepolia.');
  const accounts = await wallet.request({ method: 'eth_accounts' });
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || accounts[0].toLowerCase() !== account.toLowerCase()) {
    throw Error('Reconnect the same wallet before signing.');
  }
}

async function waitForApproval(wallet: WalletProvider, hash: MarketHex) {
  for (let check = 0; check < 45; check++) {
    const receipt = await wallet.request({ method: 'eth_getTransactionReceipt', params: [hash] }) as { status?: string } | null;
    if (receipt?.status === '0x1') return;
    if (receipt?.status === '0x0') throw Error('The wallet approval reverted on Sepolia.');
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw Error('The approval is still pending. Wait for it before submitting the order.');
}

export async function sendMarketTransactions(transactions: readonly MarketTransaction[], account: string) {
  const wallet = walletProvider();
  for (const [index, transaction] of transactions.entries()) {
    await requireWallet(wallet, account);
    const hash = await wallet.request({ method: 'eth_sendTransaction', params: [
      { from: account, to: transaction.to, data: transaction.data, value: transaction.value, chainId: chain },
    ] });
    if (typeof hash !== 'string' || !/^0x[0-9a-f]{64}$/i.test(hash)) throw Error('The wallet did not return a transaction hash.');
    if (index === transactions.length - 1) return hash as MarketHex;
    await waitForApproval(wallet, hash as MarketHex);
  }
  throw Error('The market did not prepare any wallet actions.');
}

const recoveryKey = (operationId: string) => `mukaeb-market:submitted:${operationId}`;

export async function submitMarketSettlement(id: string, transactions: MarketTransaction[], account: string) {
  const submit = async () => {
    const hash = recoverMarketHash(id) ?? await sendMarketTransactions(transactions, account);
    try { window.localStorage.setItem(recoveryKey(id), hash); } catch { /* The hash also goes into the server journal. */ }
    return marketAction('testnet', { type: 'receipt', id, hash });
  };
  return navigator.locks ? navigator.locks.request(`mukaeb-market:${account}:${id}`, submit) : submit();
}

export function recoverMarketHash(id: string): MarketHex | undefined {
  try {
    const hash = window.localStorage.getItem(recoveryKey(id));
    return hash && /^0x[0-9a-f]{64}$/i.test(hash) ? hash as MarketHex : undefined;
  } catch { return undefined; }
}
