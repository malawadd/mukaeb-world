import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Hex } from 'viem';
import type { SealTransaction, StorySealJob } from './types';

const leaseMs = 30_000;
const hourlyBudgetMs = 3_600_000;
type TransactionRow = { operation: string; name: string; seal: string; issuer: string; nonce: number; hash: Hex; envelope: string; resolved: number };

function context(row: Omit<TransactionRow, 'envelope' | 'resolved'>) {
  return Buffer.from(JSON.stringify([row.operation, row.name, row.seal, row.issuer, row.nonce, row.hash]));
}

export function openStoryJournal(path: string, key: Buffer) {
  if (key.length !== 32) throw new Error('The story journal needs a 32-byte encryption key.');
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS issuer_lease (
      issuer TEXT PRIMARY KEY, holder TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS seal_transaction (
      operation TEXT PRIMARY KEY, name TEXT NOT NULL, seal TEXT NOT NULL, issuer TEXT NOT NULL,
      nonce INTEGER NOT NULL, hash TEXT NOT NULL, envelope TEXT NOT NULL, resolved INTEGER NOT NULL DEFAULT 0,
      created INTEGER NOT NULL, UNIQUE(issuer, nonce)
    );
    CREATE INDEX IF NOT EXISTS seal_issuer_status ON seal_transaction (issuer, resolved, created);
  `);

  function acquire(issuer: string, now = Date.now()) {
    const holder = randomUUID();
    const acquired = db.prepare(`INSERT INTO issuer_lease VALUES(?, ?, ?)
      ON CONFLICT(issuer) DO UPDATE SET holder = excluded.holder, expires = excluded.expires
      WHERE issuer_lease.expires <= ?`).run(issuer, holder, now + leaseMs, now).changes > 0;
    if (!acquired) return;
    return {
      renew(at = Date.now()) {
        return db.prepare('UPDATE issuer_lease SET expires = ? WHERE issuer = ? AND holder = ? AND expires > ?')
          .run(at + leaseMs, issuer, holder, at).changes > 0;
      },
      release() { db.prepare('DELETE FROM issuer_lease WHERE issuer = ? AND holder = ?').run(issuer, holder); },
    };
  }

  function encrypt(plaintext: Hex, aad: Buffer) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(aad);
    const bytes = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
  }

  function decrypt(row: TransactionRow) {
    const bytes = Buffer.from(row.envelope, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
      .setAuthTag(bytes.subarray(12, 28)).setAAD(context(row));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8') as Hex;
  }

  return {
    acquire,
    read(issuer: string, job: StorySealJob): SealTransaction | undefined {
      const row = db.prepare('SELECT * FROM seal_transaction WHERE operation = ?').get(job.operationId) as TransactionRow | undefined;
      if (!row) return;
      if (row.issuer !== issuer || row.name !== job.fullName || row.seal !== job.publicSeal) throw new Error('The journaled ENS operation has a different binding.');
      return { hash: row.hash, nonce: row.nonce, serialized: decrypt(row) };
    },
    store(issuer: string, job: StorySealJob, transaction: SealTransaction, now = Date.now()) {
      const { hash, nonce, serialized } = transaction;
      const row = { operation: job.operationId, name: job.fullName, seal: job.publicSeal, issuer, nonce, hash };
      const envelope = encrypt(serialized, context(row));
      db.prepare(`INSERT INTO seal_transaction (operation, name, seal, issuer, nonce, hash, envelope, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(row.operation, row.name, row.seal, issuer, nonce, hash, envelope, now);
    },
    resolve(issuer: string, operationId: string) {
      db.prepare('UPDATE seal_transaction SET resolved = 1 WHERE issuer = ? AND operation = ?').run(issuer, operationId);
    },
    current(issuer: string) {
      const entry = db.prepare('SELECT operation FROM seal_transaction WHERE issuer = ? AND resolved = 0 ORDER BY created LIMIT 1')
        .get(issuer);
      return entry ? String(entry.operation) : undefined;
    },
    withinBudget(issuer: string, limit: number, now = Date.now()) {
      const row = db.prepare('SELECT COUNT(*) AS count FROM seal_transaction WHERE issuer = ? AND created > ?')
        .get(issuer, now - hourlyBudgetMs);
      return Number(row?.count) < limit;
    },
    close() { db.close(); },
  };
}

export type StoryJournal = ReturnType<typeof openStoryJournal>;
