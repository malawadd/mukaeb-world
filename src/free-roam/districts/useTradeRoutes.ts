import { useCallback, useEffect, useRef, useState } from 'react';
import { marketAction } from '../../market/client';
import type { ExpediteShipment, WorldEconomySnapshot } from '../../market/worldEconomy';

export function useTradeRoutes(open: boolean) {
  const [world, setWorld] = useState<WorldEconomySnapshot>();
  const [error, setError] = useState('');
  const [stamping, setStamping] = useState(false);
  const [now, setNow] = useState(0);
  const anchor = useRef(0);
  const active = useRef<{ controller: AbortController; stamping: boolean } | null>(null);

  const read = useCallback(async (command?: ExpediteShipment) => {
    if (active.current && (!command || active.current.stamping)) return;
    // A courier can be dispatched during polling without a stale response undoing the update.
    active.current?.controller.abort();
    const controller = new AbortController();
    active.current = { controller, stamping: !!command };
    const timer = window.setTimeout(() => controller.abort(), 10_000);
    if (command) setStamping(true);
    try {
      const response = await marketAction('fixture', command ?? { type: 'snapshot' }, controller.signal);
      if (controller.signal.aborted) return;
      const next = response.state.guild?.world;
      if (!next) throw Error('The freight office has no route records yet.');
      anchor.current = next.now - performance.now();
      setWorld(next);
      setNow(next.now);
      setError('');
    } catch (reason) {
      if (active.current?.controller === controller) {
        setError(reason instanceof Error ? reason.message : 'The freight office did not answer.');
      }
    } finally {
      window.clearTimeout(timer);
      if (active.current?.controller === controller) {
        active.current = null;
        setStamping(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setWorld(undefined);
      setStamping(false);
      setError('');
      return;
    }
    const refresh = () => { if (!document.hidden) void read(); };
    refresh();
    const poll = window.setInterval(refresh, 4_000);
    const clock = window.setInterval(() => {
      if (!document.hidden && anchor.current) setNow(anchor.current + performance.now());
    }, 1_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(clock);
      document.removeEventListener('visibilitychange', refresh);
      active.current?.controller.abort();
      active.current = null;
    };
  }, [open, read]);

  return { world, error, stamping, now, read };
}
