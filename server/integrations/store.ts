import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Operation, OperationRequest, OperationResult, Receipt } from '../../src/integrations/contracts';
import { OperationPending } from './provider';

export class OperationStore {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS operation (
        id TEXT PRIMARY KEY, claim TEXT UNIQUE, request TEXT NOT NULL, result TEXT NOT NULL, active_until INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS checkpoint (
        operation_id TEXT NOT NULL, step TEXT NOT NULL, receipt TEXT,
        PRIMARY KEY (operation_id, step)
      );
      CREATE TABLE IF NOT EXISTS write_budget (id TEXT PRIMARY KEY, station TEXT NOT NULL, started INTEGER NOT NULL);
    `);
  }

  get(id: string): Operation | undefined {
    const row = this.#db.prepare('SELECT request, result, active_until FROM operation WHERE id = ?').get(id);
    if (!row) return undefined;
    const operation = { ...JSON.parse(String(row.request)), ...JSON.parse(String(row.result)) } as Operation;
    if (operation.status === 'running' && Number(row.active_until) > 0 && Number(row.active_until) <= Date.now()) {
      return { ...operation, status: 'pending', message: 'The previous Lab session stopped. Reconcile the saved action to continue.' };
    }
    return operation;
  }

  start(request: OperationRequest, claim: string | null) {
    const running = JSON.stringify({ status: 'running', message: 'The station is working on this action.', receipts: [] });
    const inserted = this.#db.prepare(`INSERT OR IGNORE INTO operation VALUES (?, ?, ?, ?, 0)`)
      .run(request.id, claim, JSON.stringify(request), running).changes > 0;
    const row = claim ? this.#db.prepare('SELECT id FROM operation WHERE claim = ?').get(claim) : undefined;
    return { operation: this.get(String(row?.id ?? request.id)), inserted };
  }

  reserveWrite(id: string, station: string, now = Date.now()) {
    if (this.#db.prepare('SELECT id FROM write_budget WHERE id = ?').get(id)) return true;
    return this.#db.prepare(`INSERT OR IGNORE INTO write_budget
      SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM write_budget WHERE station = ? AND started > ?) < 12`)
      .run(id, station, now, station, now - 3_600_000).changes > 0;
  }

  claimWorker(id: string, now = Date.now()) {
    return this.#db.prepare(`UPDATE operation SET active_until = ?,
      result = json_set(result, '$.status', 'running', '$.message', 'The station is working on this action.')
      WHERE id = ? AND active_until <= ?`).run(now + 20_000, id, now).changes > 0;
  }

  holdWorker(id: string, now = Date.now()) {
    this.#db.prepare('UPDATE operation SET active_until = ? WHERE id = ? AND active_until > ?').run(now + 20_000, id, now);
  }

  finish(id: string, result: OperationResult) {
    const receipts = result.receipts ?? this.transactionReceipts(id);
    const hasCheckpoint = Boolean(this.#db.prepare('SELECT 1 FROM checkpoint WHERE operation_id = ? LIMIT 1').get(id));
    const status = hasCheckpoint && result.status === 'blocked' ? 'pending' : result.status;
    const release = ['denied', 'blocked', 'failed'].includes(status) && !hasCheckpoint && !receipts.some((receipt) => receipt.kind === 'transaction');
    this.#db.prepare('UPDATE operation SET result = ?, active_until = 0, claim = CASE WHEN ? THEN NULL ELSE claim END WHERE id = ?')
      .run(JSON.stringify({ ...result, status, receipts }), Number(release), id);
  }

  transactionReceipts(id: string): Receipt[] {
    return this.#db.prepare('SELECT receipt FROM checkpoint WHERE operation_id = ? AND receipt IS NOT NULL ORDER BY rowid')
      .all(id).map((row) => JSON.parse(String(row.receipt)) as Receipt).filter((receipt) => receipt.kind === 'transaction');
  }

  stepState(id: string, key: string) {
    const row = this.#db.prepare('SELECT receipt FROM checkpoint WHERE operation_id = ? AND step = ?').get(id, key);
    if (!row) return undefined;
    return row.receipt === null ? { inflight: true } : { inflight: false, receipt: JSON.parse(String(row.receipt)) as Receipt };
  }

  reconcileStep(id: string, key: string, receipt: Receipt) {
    this.#db.prepare(`UPDATE checkpoint SET receipt = ? WHERE operation_id = ? AND step = ? AND
      (receipt IS NULL OR (? = 'transaction' AND json_extract(receipt, '$.kind') = 'read'
        AND json_extract(receipt, '$.reference') = ?))`)
      .run(JSON.stringify(receipt), id, key, receipt.kind, receipt.reference);
  }

  async step(id: string, key: string, run: () => Promise<Receipt>) {
    const existing = this.stepState(id, key);
    if (existing?.receipt) return existing.receipt;
    if (existing || !this.#db.prepare('INSERT OR IGNORE INTO checkpoint VALUES (?, ?, NULL)').run(id, key).changes) {
      throw new OperationPending('Submission is uncertain. The network receipt must be reconciled before any repeat.');
    }
    try {
      const receipt = await run();
      this.reconcileStep(id, key, receipt);
      return receipt;
    } catch {
      throw new OperationPending('The network did not acknowledge this submission. No automatic repeat was sent.');
    }
  }

  close() { this.#db.close(); }
}
