import { setTimeout as delay } from 'node:timers/promises';
import type { Receipt } from '../../../../src/integrations/contracts';
import { OperationPending, ProviderFailure } from '../../provider';

const mirror = 'https://testnet.mirrornode.hedera.com/api/v1';

export function mirrorTransactionId(id: string) {
  if (/^\d+\.\d+\.\d+-\d+-\d{9}$/.test(id)) return id;
  const match = /^(\d+\.\d+\.\d+)@(\d+)\.(\d{1,9})$/.exec(id);
  if (!match) throw new ProviderFailure('Invalid Hedera transaction reference.', 'failed');
  return `${match[1]}-${match[2]}-${match[3].padStart(9, '0')}`;
}

async function readMirror(path: string) {
  const response = await fetch(`${mirror}/${path}`, { signal: AbortSignal.timeout(7000), redirect: 'error' });
  if (!response.ok) return null;
  return await response.json();
}

export async function accountBalance(id: string) {
  try {
    const row = await readMirror(`accounts/${id}`);
    const balance = row?.balance?.balance;
    if (row?.account === id && Number.isSafeInteger(balance) && balance >= 0) return balance as number;
  } catch { /* The route reports the same bounded connection error as an absent account. */ }
  throw new ProviderFailure('Could not read the configured Hedera testnet account from Mirror Node.');
}

function transferFor(record: { transfers?: { account: string; amount: number }[] }, account: string) {
  return record.transfers?.filter((entry) => entry.account === account)
    .reduce((value, entry) => value + entry.amount, 0);
}

export async function verifyTransfer(id: string, sender: string, recipient: string, tinybars: number): Promise<Receipt> {
  const reference = mirrorTransactionId(id);
  for (let attempt = 0; attempt < 4; attempt++) {
    let envelope;
    try { envelope = await readMirror(`transactions/${reference}`); } catch { /* A subsequent poll can reconcile. */ }
    const record = envelope?.transactions?.find((row: { transaction_id: string; nonce?: number; result: string }) => (
      row.transaction_id === reference && (row.nonce ?? 0) === 0 && row.result !== 'DUPLICATE_TRANSACTION'
    ));
    if (record) {
      if (record.result !== 'SUCCESS') throw new ProviderFailure('Hedera Mirror Node reported an unsuccessful testnet transfer.', 'failed');
      if (record.name !== 'CRYPTOTRANSFER' || transferFor(record, recipient) !== tinybars || (transferFor(record, sender) ?? 0) > -tinybars) {
        throw new OperationPending('Hedera Mirror Node returned mismatched transfer evidence. The Lab will not repeat this payment.');
      }
      return { kind: 'transaction', reference, url: `https://hashscan.io/testnet/transaction/${reference}` };
    }
    if (attempt < 3) await delay(900);
  }
  throw new OperationPending('Hedera Mirror Node has not indexed the transfer yet. Retry this operation to reconcile it.');
}
