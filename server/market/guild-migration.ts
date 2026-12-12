import { encodeFunctionData, getAddress, parseEventLogs, zeroHash, type Hex } from 'viem';
import type { MarketSettlement } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { MarketError } from './book';
import { bidAbi, bidOperator, guildSignerTransaction } from './guild-bid-chain';
import { guildJournal } from './guild-book';
import { guildAgent, guildChain, onchainId, registrarAbi, requireUniqueGuildIdentity, vaultAbi } from './guild-chain';
import { publishGuildNames } from './guild-ens';
import { initializeClerkGas } from './guild-license-live';
import { guildBackground, guildReceipt, markGuildProof, writeGuildSettlement } from './guild-operations';
import { clearLegacyMigration, completeLegacyMigration, ownedRegistration, stageLegacyMigration } from './guild-registration';
import type { MarketStore } from './store';

export function guildMigrationPitch(store: MarketStore, owner: string, id: string) {
  return store.change('testnet', (book) => {
    const guild = guildJournal(book, 'testnet');
    const shop = guild.shops['legacy-stall'];
    return shop?.owner === owner && shop.registrationId === id ? shop.pitch : null;
  });
}

export async function migrateLegacyGuildShop(store: MarketStore, journal: OperationStore, owner: string, id: string,
  pitch: number): Promise<MarketSettlement> {
  const address = getAddress(owner);
  const completed = store.read('testnet', (book) => {
    if (book.operations[id]?.settlement.status !== 'confirmed') return;
    const { registration } = stageLegacyMigration(book, 'testnet', owner, id, pitch);
    if (registration.phase === 'active') return book.operations[id].settlement;
  });
  if (completed) return completed;
  const chain = await guildChain(pitch);
  const { shop, registration } = store.change('testnet', (book) => stageLegacyMigration(book, 'testnet', owner, id, pitch));
  if (registration.phase === 'refunded') throw new MarketError('This migration was restored. Choose a pitch again.');
  const previous = writeGuildSettlement(store, owner, id, { status: 'pending', message: 'The Guild is moving your existing stall and its clerk.' });
  if (previous.status === 'confirmed') return previous;
  const action = `migration:${id}`;
  try {
    const { registrar, publicClient, licenseAbi } = chain;
    const licenseId = onchainId(id);
    const label = onchainId(shop.slug);
    const agent = guildAgent(shop.id).address;
    return await guildBackground(journal, action, async (context) => {
      const operator = await bidOperator(chain);
      const safe = await publicClient.getBlock({ blockTag: 'safe' });
      const [licenseOwner, , , , , refundAfter, , status] = await publicClient.readContract({ address: registrar,
        abi: licenseAbi, functionName: 'licenses', args: [licenseId], blockNumber: safe.number });
      if (status === 1 && safe.timestamp >= refundAfter) {
        if (licenseOwner !== address) throw new ProviderFailure('A different wallet owns this migration ID.', 'denied');
        const { receipt } = await guildSignerTransaction(journal, context, operator, 'migration:release', { to: registrar,
          data: encodeFunctionData({ abi: registrarAbi, functionName: 'refundLicense', args: [licenseId] }) });
        const event = parseEventLogs({ abi: registrarAbi, eventName: 'LicenseRefunded', strict: true, logs: receipt.logs })
          .find(({ address: from, args }) => getAddress(from) === registrar && args.licenseId === licenseId && args.owner === address && args.fee === 0n);
        if (!event) throw new ProviderFailure('The migration release receipt could not be verified.', 'denied');
        return writeGuildSettlement(store, owner, id, { status: 'failed', receipts: [guildReceipt(receipt.transactionHash)],
          message: 'The migration expired and your original stall was restored. You can choose a pitch again.' }, (book) => {
          markGuildProof(book, owner, id, receipt.transactionHash, receipt.blockNumber);
          clearLegacyMigration(book, owner, id);
        });
      }
      if (status === 3 || status === 0 && Number(safe.timestamp) * 1_000 > registration.expiresAt
        && !context.stepState('migration:start')) {
        return writeGuildSettlement(store, owner, id, { status: 'failed', message: 'Your original stall was restored. Choose a pitch to try again.' },
          (book) => { clearLegacyMigration(book, owner, id); });
      }
      const used = await publicClient.readContract({ address: registrar, abi: registrarAbi, functionName: 'ownerLicense', args: [address] });
      if (used !== zeroHash && used !== licenseId) throw new ProviderFailure('This wallet already owns a different registered stall.', 'denied');
      const finalizing = context.stepState('migration:finalize:hash')?.receipt || context.stepState('migration:finalize')?.receipt;
      if (!finalizing) await requireUniqueGuildIdentity(chain, address, label, licenseId);
      const start = await guildSignerTransaction(journal, context, operator, 'migration:start', { to: registrar, maximumGas: 24_000_000n,
        data: encodeFunctionData({ abi: licenseAbi, functionName: 'beginMigration', args: [licenseId, pitch, label, address, agent] }) });
      const payment = parseEventLogs({ abi: licenseAbi, eventName: 'LicenseStarted', strict: true, logs: start.receipt.logs })
        .find(({ address: from, args }) => getAddress(from) === registrar && args.licenseId === licenseId && args.owner === address
          && args.pitch === pitch && args.agent === agent && args.label === label && args.fee === 0n);
      if (!payment) throw new ProviderFailure('The receipt did not create a fee-free stall migration.', 'denied');
      const { vault, refundAfter: actualDeadline } = payment.args;
      const startedProof = guildReceipt(start.receipt.transactionHash);
      writeGuildSettlement(store, owner, id, { status: 'pending', receipts: [startedProof],
        message: 'The fee-free vault is ready. Verifying the stall and clerk ENS records.' }, (book) => {
        ownedRegistration(guildJournal(book, 'testnet'), owner, id).expiresAt = Number(actualDeadline) * 1_000;
        markGuildProof(book, owner, id, start.receipt.transactionHash, start.receipt.blockNumber);
      });
      const [vaultOwner, vaultAgent, issuer] = await Promise.all([
        publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'owner' }),
        publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' }),
        publicClient.readContract({ address: vault, abi: bidAbi, functionName: 'registrar' }),
      ]);
      if (vaultOwner !== address || vaultAgent !== agent || issuer !== registrar) throw new ProviderFailure('The migrated vault roles are invalid.', 'denied');
      const names = await publishGuildNames(context, { parent: chain.parent, id: shop.id, slug: shop.slug, vault, signer: agent },
        guildSignerTransaction.bind(null, journal));
      await initializeClerkGas(journal, context, operator, agent);
      if (!finalizing) await requireUniqueGuildIdentity(chain, address, label, licenseId);
      const { receipt } = await guildSignerTransaction(journal, context, operator, 'migration:finalize', { to: registrar,
        data: encodeFunctionData({ abi: registrarAbi, functionName: 'finalizeLicense', args: [licenseId, names.proof] }) });
      const finalized = parseEventLogs({ abi: registrarAbi, eventName: 'LicenseFinalized', strict: true, logs: receipt.logs })
        .find(({ address: from, args }) => getAddress(from) === registrar && args.licenseId === licenseId && args.vault === vault && args.ensProof === names.proof);
      if (!finalized) throw new ProviderFailure('The registrar did not finalize this stall migration.', 'denied');
      const receipts = [startedProof, ...(names.receipt ? [names.receipt] : []), guildReceipt(receipt.transactionHash)];
      return writeGuildSettlement(store, owner, id, { status: 'confirmed', hash: receipt.transactionHash, receipts,
        message: 'Your existing stall and clerk moved to a licensed pitch without a new fee.' }, (book) => {
        markGuildProof(book, owner, id, receipt.transactionHash, receipt.blockNumber);
        completeLegacyMigration(book, 'testnet', owner, id, { ens: names.ens, clerkEns: names.clerkEns, vault, signer: agent, receipts });
      });
    });
  } catch (error) {
    if (!(error instanceof ProviderFailure) && !(error instanceof OperationPending)) throw error;
    const hash = journal.stepState(`guild:${action}`, 'migration:start:hash')?.receipt?.reference as Hex | undefined;
    return writeGuildSettlement(store, owner, id, { status: 'pending', message: error.message, receipts: hash ? [guildReceipt(hash)] : undefined });
  }
}
