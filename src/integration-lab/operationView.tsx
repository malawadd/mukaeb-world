import type { Operation, OperationStatus } from '../integrations/contracts';
import styles from './lab.module.css';

const labels: Record<OperationStatus, string> = {
  running: 'Running', ready: 'Ready', confirmed: 'Confirmed', denied: 'Denied', blocked: 'Blocked', failed: 'Failed', pending: 'Pending',
};

export function latest(operations: readonly Operation[], action: Operation['action']) {
  return [...operations].reverse().find((entry) => entry.action === action);
}

export function isReady(operation?: Operation) {
  return operation?.status === 'ready' || operation?.status === 'confirmed';
}

export function formatReceiptUrl(raw?: string) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}

type Props = { operation?: Operation; recover: (value: Operation) => void };

export function OperationView({ operation, recover }: Props) {
  if (!operation) return null;
  const { mode, status, receipts } = operation;
  const simulated = mode === 'fixture' && status === 'confirmed';
  return (
    <div className={styles.operation} aria-live="polite" data-operation-status={status}>
      <div className={styles.operationHead}>
        <strong>{mode === 'fixture' ? 'Fixture' : 'Testnet'}</strong>
        <strong>{simulated ? 'Simulated' : labels[status]}</strong>
      </div>
      <p>{operation.message}</p>
      {operation.action === 'narrate' && typeof operation.data?.source === 'string' && <span className={styles.context}>
        {operation.data.source === 'authored' ? 'Authored dialogue' : operation.data.source}
      </span>}
      {receipts.length > 0 && <ul className={styles.receipts}>{receipts.map((receipt, i) => {
        const url = formatReceiptUrl(receipt.url);
        return <li key={`${i}:${receipt.reference}`}>
          <span>{receipt.kind === 'transaction' ? 'Transaction' : receipt.kind === 'simulation' ? 'Simulation' : 'Network read'}</span>
          {url ? <a href={url} target="_blank" rel="noreferrer">View evidence</a> : <code title={receipt.reference}>{receipt.reference}</code>}
        </li>;
      })}</ul>}
      {(status === 'pending' || status === 'running') && <button type="button" onClick={() => recover(operation)}>Reconcile operation</button>}
    </div>
  );
}
