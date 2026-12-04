import { useCallback, useEffect, useRef, useState } from 'react';
import type { IntegrationMode, LabStatus, Operation, OperationRequest, StationActions, StationId } from '../integrations/contracts';

const api = '/api/integrations';
const cacheKey = 'mukaeb:lab-operations:v1';
const transient = new Set(['running', 'pending']);
export const operationActive = (operation?: Operation) => Boolean(operation && transient.has(operation.status));

export function mergeOperation(history: readonly Operation[], operation: Operation, submittedId = operation.id) {
  const belongsToResponse = (entry: Operation) => entry.id === operation.id || entry.id === submittedId;
  const last = history.reduce((index, entry, current) => belongsToResponse(entry) ? current : index, -1);
  if (last < 0) return [...history, operation];
  return history.flatMap((entry, index) => belongsToResponse(entry) ? (index === last ? [operation] : []) : [entry]);
}

function restoredOperations(): Operation[] {
  try {
    const cached: unknown = JSON.parse(sessionStorage.getItem(cacheKey) ?? '[]');
    return Array.isArray(cached) ? cached.filter((entry) => typeof entry?.id === 'string' && Array.isArray(entry.receipts)) : [];
  } catch { return []; }
}

async function responseJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(`Lab backend returned ${response.status}.`);
  return await response.json() as T;
}

function comparable(operation: OperationRequest) {
  return `${operation.station}|${operation.mode}|${operation.action}|${JSON.stringify(operation.input)}`;
}

const resultActions = new Set(['settle', 'swap', 'deliver', 'refund', 'open']);
type NarrationInput = { beat: 'greeting' | 'result' };
type Actions<S extends StationId> = keyof StationActions[S] | 'narrate';
type Input<S extends StationId, A extends Actions<S>> = A extends keyof StationActions[S] ? StationActions[S][A] : NarrationInput;

export function useLabOperations() {
  const [configuration, setConfiguration] = useState<LabStatus>();
  const [connectError, setConnectError] = useState(false);
  const [operations, setOperations] = useState(restoredOperations);
  const current = useRef(operations);
  const requests = useRef(new Map<string, Promise<void>>());

  const store = useCallback((operation: Operation, submittedId = operation.id) => {
    const list = mergeOperation(current.current, operation, submittedId);
    current.current = list.filter((item, i) => i >= list.length - 55 || operationActive(item));
    setOperations(current.current);
    try { sessionStorage.setItem(cacheKey, JSON.stringify(current.current)); } catch { /* Private mode may disable session storage. */ }
  }, []);

  const reconnect = useCallback(async () => {
    setConnectError(false);
    try {
      const settings = await fetch(`${api}/status`, { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(responseJson<LabStatus>);
      setConfiguration(settings);
    } catch { setConnectError(true); }
  }, []);

  useEffect(() => { void reconnect(); }, [reconnect]);

  const refresh = useCallback(async (id: string) => {
    const snapshot = current.current.find((item) => item.id === id);
    if (!snapshot) return;
    try {
      const response = await fetch(`${api}/operations/${encodeURIComponent(id)}`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (response.status === 404) return;
      const operation = await responseJson<Operation>(response);
      if (current.current.find((item) => item.id === id) === snapshot && !requests.current.has(id)) store(operation);
    } catch { /* Keep the same operation ID until the backend can report its state. */ }
  }, [store]);

  useEffect(() => {
    const poll = window.setInterval(() => {
      for (const entry of current.current) {
        if (operationActive(entry) && !requests.current.has(entry.id)) void refresh(entry.id);
      }
    }, 1450);
    return () => window.clearInterval(poll);
  }, [refresh]);

  function post(request: OperationRequest) {
    const sending = requests.current.get(request.id);
    if (sending) return sending;
    const task = (async () => {
      try {
        const response = await fetch(`${api}/operations`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), signal: AbortSignal.timeout(10000),
        });
        if (!response.ok && response.status >= 400 && response.status < 500) {
          const error = await response.json().catch(() => null) as { error?: unknown } | null;
          store({ ...request, status: 'failed', message: typeof error?.error === 'string' ? error.error : 'The Lab rejected this operation.', receipts: [] });
          return;
        }
        store(await responseJson<Operation>(response), request.id);
      } catch {
        store({ ...request, status: 'pending', message: 'The connection was interrupted. Check this operation before trying again.', receipts: [] });
      } finally { requests.current.delete(request.id); }
    })();
    requests.current.set(request.id, task);
    return task;
  }

  function start<S extends StationId, A extends Actions<S>>(station: S, mode: IntegrationMode, action: A, input: Input<S, A>) {
    const request = { id: crypto.randomUUID(), station, mode, action, input } as OperationRequest;
    const prior = [...current.current].reverse().find((op) => comparable(op) === comparable(request)
      && (operationActive(op) || (resultActions.has(op.action) && op.status === 'confirmed')));
    if (prior) return prior.id;
    store({ ...request, status: 'running', message: 'Starting operation…', receipts: [] });
    void post(request);
    return request.id;
  }

  function recover(operation: Operation) {
    const { id, station, mode, action, input } = operation;
    void post({ id, station, mode, action, input } as OperationRequest);
  }

  return { configuration, connectError, reconnect, operations, start, recover };
}
