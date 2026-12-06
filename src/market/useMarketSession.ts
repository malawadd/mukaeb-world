import { useCallback, useEffect, useRef, useState } from 'react';
import { connectMarketWallet, marketAction, recoverMarketHash, submitMarketSettlement } from './client';
import type { MarketCommand, MarketMode, MarketResponse, MarketSettlement, MarketSnapshot } from './protocol';

export function useMarketSession() {
  const [mode, setMode] = useState<MarketMode>('fixture');
  const [state, setState] = useState<MarketSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const run = useCallback(async (operation: () => Promise<MarketResponse>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await operation();
      setState(result.state);
      return result;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The market did not answer.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  const action = useCallback((command: MarketCommand) => run(() => marketAction(mode, command)), [mode, run]);
  useEffect(() => { void action({ type: 'snapshot' }); }, [action]);

  function changeMode(next: MarketMode) {
    if (mode === next || lock.current) return;
    setState(null);
    setMode(next);
  }

  function settle(operation: MarketSettlement) {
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

  return { mode, state, error, busy, action, changeMode, settle,
    connect: () => run(connectMarketWallet),
    disconnect: () => action({ type: 'disconnect' }),
  };
}

export type MarketSession = ReturnType<typeof useMarketSession>;
