import type { WindscarFreightStage } from '../../market/protocol';
import type { DistrictFreightModel } from './useDistrictFreight';
import styles from './districtFreight.module.css';

const stages = {
  accepted: 'Order accepted',
  packed: 'Crate aboard',
  weighed: 'Load weighed',
  received: 'Crate received',
  cancelled: 'Shipment cancelled',
} as const satisfies Record<WindscarFreightStage, string>;

export function DistrictFreight({ freight }: { freight: DistrictFreightModel }) {
  if (!freight.joined) return null;
  const { busy, error, ledger, instruction, label, canAct, canCancel, canRefresh } = freight;
  const shipment = ledger?.shipment;
  return (
    <details className={styles.freight}>
      <summary aria-label="Salt freight">Salt freight{shipment && ' · ' + stages[shipment.stage]}</summary>
      <section className={styles.body} aria-label="Practice salt freight"
        data-freight-stage={shipment?.stage ?? 'none'} data-freight-id={shipment?.id} aria-busy={busy}>
        {ledger && (
          <dl className={styles.tally}>
            <div><dt>Funded shipments</dt><dd>{ledger.available}</dd></div>
            <div><dt>Provisioner stock</dt><dd>{ledger.stock} crates</dd></div>
            <div><dt>Your purse</dt><dd>{ledger.wind} WIND</dd></div>
          </dl>
        )}
        {ledger?.receipt && (
          <p role="status" data-freight-receipt={ledger.receipt.id}>
            Receipt recorded. The provisioner has your crate. You earned {ledger.receipt.payout} WIND.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Checking the Practice freight ledger…</p>}
        {instruction && <p>{instruction}</p>}
        <div className={styles.actions}>
          {label && <button type="button" disabled={!canAct} onClick={freight.act}>{label}</button>}
          {canCancel && <button type="button" className={styles.secondary} onClick={freight.cancel}>Cancel shipment</button>}
          <button type="button" className={styles.secondary} disabled={!canRefresh} onClick={freight.refresh}>
            {error ? 'Check shipment again' : 'Refresh ledger'}
          </button>
        </div>
      </section>
    </details>
  );
}
