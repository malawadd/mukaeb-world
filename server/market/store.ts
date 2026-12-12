import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getAddress, verifyMessage } from 'viem';
import type { MarketHex, MarketMode } from '../../src/market/protocol';
import { MarketError, newBook, type MarketBook } from './book';

type Session = { key: string; wallet: MarketHex | null };
const sessionLife = 7 * 24 * 60 * 60_000;
const cookieName = 'mukaeb_market';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export class MarketStore {
  readonly #db: DatabaseSync;
  readonly #testnet?: MarketStore;
  readonly #viewBooks = new Map<MarketMode, { version: number; book: MarketBook }>();

  constructor(path: string, readonly marketId: string, testnetPath?: string) {
    if (testnetPath && path !== testnetPath) this.#testnet = new MarketStore(testnetPath, marketId);
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS market_book (scope TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS market_session (key TEXT PRIMARY KEY, wallet TEXT, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS market_challenge (
        id TEXT PRIMARY KEY, session_key TEXT NOT NULL, wallet TEXT NOT NULL, message TEXT NOT NULL, expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS market_payload (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    `);
  }

  change<T>(mode: MarketMode, change: (state: MarketBook) => T): T {
    if (mode === 'testnet' && this.#testnet) return this.#testnet.change(mode, change);
    const scope = `${this.marketId}:${mode}`;
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const row = this.#db.prepare('SELECT body FROM market_book WHERE scope = ?').get(scope);
      const state = row ? JSON.parse(String(row.body)) as MarketBook : newBook();
      const value = change(state);
      this.#db.prepare('INSERT OR REPLACE INTO market_book VALUES (?, ?)').run(scope, JSON.stringify(state));
      this.#db.exec('COMMIT');
      this.#viewBooks.delete(mode);
      return value;
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
  }

  read<T>(mode: MarketMode, select: (state: MarketBook) => T): T {
    if (mode === 'testnet' && this.#testnet) return this.#testnet.read(mode, select);
    const row = this.#db.prepare('SELECT body FROM market_book WHERE scope = ?').get(`${this.marketId}:${mode}`);
    return select(row ? JSON.parse(String(row.body)) as MarketBook : newBook());
  }

  // Only snapshot projections use this cache. They recompute time-sensitive fields on every read.
  readSnapshot<T>(mode: MarketMode, project: (book: MarketBook) => T): T {
    if (mode === 'testnet' && this.#testnet) return this.#testnet.readSnapshot(mode, project);
    const version = Number(this.#db.prepare('PRAGMA data_version').get()?.data_version);
    let cached = this.#viewBooks.get(mode);
    if (!cached || cached.version !== version) {
      cached = { version, book: this.read(mode, (book) => book) };
      this.#viewBooks.set(mode, cached);
    }
    return structuredClone(project(cached.book));
  }

  payload<T>(id: string): T | undefined {
    // Only signed Testnet operations and real quotes use these recovery payloads.
    if (this.#testnet) return this.#testnet.payload<T>(id);
    const row = this.#db.prepare('SELECT body FROM market_payload WHERE id = ?').get(id);
    return row ? JSON.parse(String(row.body)) as T : undefined;
  }

  savePayload(id: string, value: unknown): void {
    if (this.#testnet) return this.#testnet.savePayload(id, value);
    this.#db.prepare('INSERT OR REPLACE INTO market_payload VALUES (?, ?)').run(id, JSON.stringify(value));
  }

  session(header: string | undefined, secure: boolean): { session: Session; cookie?: string } {
    const token = header?.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${cookieName}=`))
      ?.slice(cookieName.length + 1);
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const key = hash(token);
      const row = this.#db.prepare('SELECT wallet FROM market_session WHERE key = ? AND expires > ?').get(key, Date.now());
      if (row) return { session: { key, wallet: row.wallet as MarketHex | null } };
    }
    const fresh = randomBytes(32).toString('hex');
    const key = hash(fresh);
    this.#db.prepare('INSERT INTO market_session VALUES (?, NULL, ?)').run(key, Date.now() + sessionLife);
    return { session: { key, wallet: null },
      cookie: `${cookieName}=${fresh}; Path=/api/market; HttpOnly; SameSite=Strict; Max-Age=${sessionLife / 1000}${secure ? '; Secure' : ''}` };
  }

  challenge(session: Session, rawAddress: MarketHex, origin: string) {
    const address = getAddress(rawAddress).toLowerCase() as MarketHex;
    const id = randomUUID();
    const expires = Date.now() + 5 * 60_000;
    const message = [
      'Sign in to Mukaeb World Caravan Exchange', '', `Wallet: ${address}`,
      `Origin: ${origin}`, 'Chain ID: 11155111', `Challenge: ${id}`, `Expires: ${new Date(expires).toISOString()}`,
    ].join('\n');
    this.#db.prepare('DELETE FROM market_challenge WHERE expires <= ? OR session_key = ?').run(Date.now(), session.key);
    this.#db.prepare('INSERT INTO market_challenge VALUES (?, ?, ?, ?, ?)').run(id, session.key, address, message, expires);
    return { id, message };
  }

  async authenticate(session: Session, challengeId: string, signature: MarketHex) {
    const row = this.#db.prepare('SELECT wallet, message FROM market_challenge WHERE id = ? AND session_key = ? AND expires > ?')
      .get(challengeId, session.key, Date.now());
    if (!row) throw new MarketError('Request a fresh wallet sign-in challenge.');
    const wallet = String(row.wallet) as MarketHex;
    const valid = await verifyMessage({ address: wallet, message: String(row.message), signature }).catch(() => false);
    if (!valid) throw new MarketError('The signature does not match the selected wallet.');
    if (!this.#db.prepare('DELETE FROM market_challenge WHERE id = ? AND session_key = ? AND expires > ?')
      .run(challengeId, session.key, Date.now()).changes) throw new MarketError('That challenge was already used.');
    this.#db.prepare('UPDATE market_session SET wallet = ?, expires = ? WHERE key = ?').run(wallet, Date.now() + sessionLife, session.key);
    session.wallet = wallet;
  }

  disconnect(session: Session) {
    this.#db.prepare('UPDATE market_session SET wallet = NULL WHERE key = ?').run(session.key);
    this.#db.prepare('DELETE FROM market_challenge WHERE session_key = ?').run(session.key);
    session.wallet = null;
  }

  close() { this.#testnet?.close(); this.#db.close(); }
}
