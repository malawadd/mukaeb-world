import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { MarketStore } from './store';

it('resumes an existing Testnet journal without displacing Practice sessions or mixing recovery tickets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mukaeb-journal-'));
  const practice = join(dir, 'local.sqlite');
  const live = join(dir, 'testnet.sqlite');
  const main = new MarketStore(practice, 'exchange');
  const remote = new MarketStore(live, 'exchange');
  const session = main.session(undefined, false);
  main.change('fixture', book => { book.stock['salt-crate'] = 12; });
  main.change('testnet', book => { book.stock['salt-crate'] = 7; });
  remote.change('testnet', book => { book.stock['salt-crate'] = 21; });
  remote.savePayload('pending', { order: 357 });
  const service = new MarketStore(practice, 'exchange', live);
  try {
    expect(service.session(session.cookie, false).session.key).toBe(session.session.key);
    expect(service.readSnapshot('fixture', b => b.stock['salt-crate'])).toBe(12);
    expect(service.readSnapshot('testnet', b => b.stock['salt-crate'])).toBe(21);
    expect(service.payload('pending')).toEqual({ order: 357 });
    service.change('testnet', book => { book.stock['salt-crate']--; });
    service.savePayload('proof', 'settled');
    expect(remote.payload('proof')).toBe('settled');
    expect(main.payload('proof')).toBeUndefined();
    expect(remote.read('testnet', b => b.stock['salt-crate'])).toBe(20);
    expect(main.read('testnet', b => b.stock['salt-crate'])).toBe(7);
    remote.change('testnet', book => { book.stock['salt-crate']--; });
    expect(service.readSnapshot('testnet', b => b.stock['salt-crate'])).toBe(19);
  } finally {
    service.close();
    main.close();
    remote.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
