import { useCallback, useEffect, useRef, useState } from 'react';
import { connectMarketWallet, marketAction, recoverMarketHash, submitMarketSettlement } from './client';
import type { MarketCommand, MarketMode, MarketResponse, MarketSettlement, MarketSnapshot } from './protocol';

const refreshPeriod = 5_000;
const refreshTimeout = 20_000;

function walletReceipts(state: MarketSnapshot | null) {
  return state?.operations.flatMap((operation): Extract<MarketCommand, { type: 'receipt' }>[] => {
    if (operation.kind !== 'exchange' && operation.kind !== 'checkout' && operation.kind !== 'guild') return [];
    if (operation.status !== 'ready' && operation.status !== 'pending') return [];
    const hash = operation.hash ?? recoverMarketHash(operation.id);
    return hash ? [{ type: 'receipt', id: operation.id, hash }] : [];
  }) ?? [];
}

function newerSnapshot(next: MarketSnapshot, previous: MarketSnapshot | null): MarketSnapshot {
  if (next.mode !== 'testnet' || previous?.mode !== 'testnet' || !next.wallet || next.wallet !== previous.wallet) return next;
  const unavailable = next.balances.WIND === '—' || next.balances.GLASS === '—';
  const older = next.balanceBlock !== undefined && previous.balanceBlock !== undefined
    && next.balanceBlock < previous.balanceBlock;
  return unavailable || older ? { ...next, balances: previous.balances, balanceBlock: previous.balanceBlock } : next;
}

export function useMarketSession(watchMarket: 'roam' | 'book' | false = false) {
  const [mode, setMode] = useState<MarketMode>('fixture');
  const [state, setState] = useState<MarketSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const latest = useRef<MarketSnapshot | null>(null);
  const background = useRef<AbortController | null>(null);
  const live = state?.live;
  const wallet = state?.wallet;
  const shop = state?.guild?.own;
  const clerkGoal = shop?.clerkGoal;
  const followClerk = clerkGoal?.status === 'running' || clerkGoal?.status === 'paused' && Boolean(clerkGoal.nextRunAt)
    || Boolean(shop && state?.guild?.orders.some((order) => order.shopId === shop.id));
  const testnetAvailable = Boolean(live && (live.enabled ?? (live.bank || live.checkout || live.worker)));

  const apply = useCallback((next: MarketSnapshot) => {
    latest.current = newerSnapshot(next, latest.current);
    setState(latest.current);
  }, []);

  const run = useCallback(async (operation: () => Promise<MarketResponse>, nextMode?: MarketMode) => {
    if (lock.current) return;
    lock.current = true;
    background.current?.abort();
    setBusy(true);
    setError(null);
    try {
      const result = await operation();
      apply(result.state);
      if (nextMode) setMode(nextMode);
      return result;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The market did not answer.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [apply]);

  const action = useCallback((command: MarketCommand) => run(() => marketAction(mode, command)), [mode, run]);
  useEffect(() => { void run(() => marketAction('fixture', { type: 'snapshot' })); }, [run]);

  useEffect(() => {
    if (!watchMarket && (mode === 'testnet' ? !wallet : !followClerk)) return;
    let cursor = 0;
    let active: AbortController | undefined;

    async function refresh() {
      if (document.hidden || lock.current || background.current) return;
      const receipts = mode === 'testnet' ? walletReceipts(latest.current) : [];
      const receipt = receipts.length ? receipts[cursor++ % receipts.length] : undefined;
      const request = new AbortController();
      active = background.current = request;
      const timer = window.setTimeout(() => request.abort(), refreshTimeout);
      const read = (command: MarketCommand) => marketAction(mode, command, request.signal).catch(() => null);
      try {
        let response = receipt ? await read(receipt) : null;
        if (!response && !request.signal.aborted) response = await read({ type: 'snapshot' });
        if (response && !request.signal.aborted) apply(response.state);
      } finally {
        window.clearTimeout(timer);
        if (background.current === request) background.current = null;
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, refreshPeriod);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [apply, followClerk, mode, wallet, watchMarket]);

  function changeMode(next: MarketMode) {
    if (mode === next || lock.current) return;
    if (next === 'testnet' && !testnetAvailable) {
      setError(live?.reason ?? 'The market server is unavailable.');
      return;
    }
    return run(() => marketAction(next, { type: 'snapshot' }), next);
  }

  function settle(operation: MarketSettlement) {
    if (operation.kind === 'credit') return action({ type: 'claim-credit', id: operation.id });
    const hash = operation.hash ?? recoverMarketHash(operation.id);
    if (hash) return action({ type: 'receipt', id: operation.id, hash });
    if (operation.kind === 'restock') return action({ type: 'restock', id: operation.id });
    if (operation.transactions?.length && state?.wallet) {
      const account = state.wallet;
      const transactions = operation.transactions;
      return run(() => submitMarketSettlement(operation.id, transactions, account));
    }
    setError('Reconnect the wallet that started this order to continue.');
  }

  return { mode, state, error, busy, action, changeMode, settle, testnetAvailable,
    connect: () => run(connectMarketWallet),
    disconnect: () => action({ type: 'disconnect' }),
  };
}

export type MarketSession = ReturnType<typeof useMarketSession>;
