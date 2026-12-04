import { AgentMode, HederaBuilder, ReturnBytesStrategy } from '@hashgraph/hedera-agent-kit';
import { Client, Hbar, PrivateKey, Transaction } from '@hiero-ledger/sdk';
import type { ProviderContext } from '../../provider';
import { OperationPending, ProviderFailure } from '../../provider';
import { mirrorTransactionId, verifyTransfer } from './mirror';

type Role = 'treasury' | 'npc';
export type TestAccounts = { treasury: string; npc: string; supplier: string };
export const tinybarsPerCredit = 100_000;
export const testTransferFeeCap = 1_000_000;

export function configuredAccounts(): TestAccounts | undefined {
  const treasury = process.env.MUKAEB_HEDERA_TREASURY_ID?.trim();
  const npc = process.env.MUKAEB_HEDERA_NPC_ID?.trim();
  const supplier = process.env.MUKAEB_HEDERA_SUPPLIER_ID?.trim();
  if (!treasury || !npc || !supplier || ![treasury, npc, supplier].every((id) => /^0\.0\.[1-9]\d{0,17}$/.test(id))) return;
  if (new Set([treasury, npc, supplier]).size !== 3) return;
  if (!process.env.MUKAEB_HEDERA_TREASURY_KEY?.trim() || !process.env.MUKAEB_HEDERA_NPC_KEY?.trim()) return;
  return { treasury, npc, supplier };
}

function privateKey(role: Role) {
  const secret = role === 'treasury' ? process.env.MUKAEB_HEDERA_TREASURY_KEY : process.env.MUKAEB_HEDERA_NPC_KEY;
  try { return PrivateKey.fromStringDer(secret?.trim().replace(/^0x/, '') ?? ''); }
  catch { throw new ProviderFailure(`The configured Hedera ${role} key must be a DER-encoded testnet private key.`); }
}

function newClient() {
  return Client.forTestnet().setMaxAttempts(1).setRequestTimeout(9000);
}

export function buildTransfer(sender: string, recipient: string, tinybars: number) {
  if (!Number.isSafeInteger(tinybars) || tinybars < 1 || tinybars > 30 * tinybarsPerCredit) {
    throw new ProviderFailure('Hedera transfer is outside the Lab credit limit.', 'denied');
  }
  return HederaBuilder.transferHbar({
    hbarTransfers: [
      { accountId: sender, amount: Hbar.fromTinybars(-tinybars) },
      { accountId: recipient, amount: Hbar.fromTinybars(tinybars) },
    ],
  }).setMaxTransactionFee(Hbar.fromTinybars(testTransferFeeCap)).setRegenerateTransactionId(false);
}

export async function transfer(
  context: ProviderContext, accounts: TestAccounts, stage: 'income' | 'expense', tinybars: number,
) {
  const role = stage === 'income' ? 'treasury' : 'npc';
  const recipient = stage === 'income' ? accounts.npc : accounts.supplier;
  const sender = accounts[role];
  const key = `hedera-${stage}`;
  const existing = context.stepState(key);
  let reference = (existing?.receipt ?? context.stepState(`${key}-prepared`)?.receipt)?.reference;

  if (!existing?.inflight && !existing?.receipt) {
    const signer = privateKey(role);
    const client = newClient();
    try {
      client.setOperator(sender, signer);
      const prepared = await new ReturnBytesStrategy().handle(buildTransfer(sender, recipient, tinybars), client, {
        mode: AgentMode.RETURN_BYTES, accountId: sender,
      });
      const preparedReference = mirrorTransactionId(prepared.transactionId);
      const transaction = Transaction.fromBytes(prepared.bytes);
      // The SDK locks the frozen transaction ID when it is read.
      if (transaction.transactionId?.toString() !== prepared.transactionId) {
        throw new ProviderFailure('Hedera Agent Kit returned a mismatched transaction reference.');
      }
      const signed = await transaction.sign(signer);
      const receipt = await context.step(key, async () => {
        await context.step(`${key}-prepared`, async () => ({ kind: 'simulation', reference: preparedReference }));
        try { await signed.execute(client); }
        catch { throw new OperationPending('A Hedera submission may have reached testnet. Retry this operation to reconcile it.'); }
        return { kind: 'read', reference: preparedReference };
      });
      reference = receipt.reference;
    } finally { client.close(); }
  }

  if (!reference) throw new OperationPending('Hedera transaction preparation was interrupted before a reference was recorded.');
  const verified = await verifyTransfer(reference, sender, recipient, tinybars);
  context.reconcileStep(key, verified);
  return verified;
}
