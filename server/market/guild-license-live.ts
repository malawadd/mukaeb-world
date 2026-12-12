import { encodeFunctionData, getAddress, parseEventLogs, zeroHash, type Hex } from 'viem';
import type { GuildCommand } from '../../src/market/guildProtocol';
import type { MarketSettlement } from '../../src/market/protocol';
import { OperationPending, ProviderFailure, type ProviderContext } from '../integrations/provider';
import { sepoliaContext, type SepoliaSigner } from '../integrations/signing/sepolia';
import type { Address } from 'viem';
import type { OperationStore } from '../integrations/store';
import { walletCall } from './bank-chain';
import { guildSignerTransaction } from './guild-bid-chain';
import { MarketError } from './book';
import { day, guildJournal } from './guild-book';
import { guildAgent, guildChain, licenseCalls, onchainId, registrarAbi, requireUniqueGuildIdentity, townUnits, vaultAbi } from './guild-chain';
import { publishGuildNames } from './guild-ens';
import { activateRegistration, ownedRegistration, refundRegistration, stageRegistration } from './guild-registration';
import { guildBackground, guildReceipt, markGuildProof, saveWalletTicket, writeGuildSettlement } from './guild-operations';
import type { MarketStore } from './store';

type Chain = Awaited<ReturnType<typeof guildChain>>;
type License = Extract<GuildCommand, { type: 'license' }>;
const refundId = (id: string) => {
  const hex = onchainId(`refund:${id}`).slice(2);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

export class GuildLicenseLive {
  constructor(readonly store: MarketStore, readonly journal: OperationStore) {}

  async buy(owner: string, action: License): Promise<MarketSettlement> {
    const loaded = this.store.read('testnet', (book) => {
      const registration = stageRegistration(book, 'testnet', owner, action);
      if (registration.phase === 'refunded') throw new MarketError('This registration has been refunded.');
      const shop = guildJournal(book, 'testnet').shops[registration.shopId];
      return { registration, shop };
    });
    const { registration, shop } = loaded;
    if (registration.phase === 'active') return this.resume(owner, registration.id);
    const chain = await guildChain(action.pitch);
    const expiresAt = registration.expiresAt - 23 * 60 * 60_000;
    const transactions = await licenseCalls(chain, getAddress(owner),
      { id: registration.id, shopId: shop.id, pitch: shop.pitch!, slug: shop.slug, expiresAt });
    this.store.change('testnet', (book) => stageRegistration(book, 'testnet', owner, action, registration.expiresAt - day));
    if (!transactions.length) return this.resume(owner, action.id, chain);
    return saveWalletTicket(this.store, owner, action, transactions, expiresAt);
  }

  private load(owner: string, id: string) {
    return this.store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const registration = ownedRegistration(guild, owner, id);
      return { registration, shop: guild.shops[registration.shopId], operation: book.operations[id]?.settlement };
    });
  }

  private async purchase(chain: Chain, id: string, owner: string, hash?: Hex) {
    const args = { licenseId: onchainId(id), owner: getAddress(owner) };
    if (hash) {
      const receipt = await chain.publicClient.getTransactionReceipt({ hash }).catch(() => null);
      if (receipt?.status === 'success') {
        const event = parseEventLogs({ abi: chain.licenseAbi, eventName: 'LicenseStarted', logs: receipt.logs, strict: true })
          .find((log) => log.address.toLowerCase() === chain.registrar.toLowerCase()
            && log.args.licenseId === args.licenseId && log.args.owner === args.owner);
        if (event) return event;
      }
    }
    const current = await chain.publicClient.readContract({ address: chain.registrar, abi: registrarAbi,
      functionName: 'ownerLicense', args: [args.owner] });
    if (current !== args.licenseId) return;
    const head = await chain.publicClient.getBlockNumber();
    // The original event stays indexed by license and wallet, including when a browser loses its submitted hash.
    for (let upper = head; upper > 0n && head - upper < 9_000n;) {
      const lower = upper > 1_500n ? upper - 1_500n : 0n;
      const [event] = await chain.publicClient.getContractEvents({ address: chain.registrar, abi: chain.licenseAbi,
        eventName: 'LicenseStarted', args, fromBlock: lower, toBlock: upper, strict: true });
      if (event) return event;
      if (lower === 0n) break;
      upper = lower - 1n;
    }
  }

  async resume(owner: string, id: string, connection?: Chain, hash?: Hex): Promise<MarketSettlement> {
    const { registration, shop, operation } = this.load(owner, id);
    if (registration.phase === 'active' && operation) return operation;
    if (!shop || registration.phase !== 'pending') throw new MarketError('This license is no longer pending.');
    const chain = connection ?? await guildChain(shop.pitch ?? undefined);
    const payment = await this.purchase(chain, id, owner, hash ?? operation?.hash);
    if (!payment?.transactionHash) {
      if (operation?.status === 'pending' && !hash) return operation;
      if (!hash) {
        const expiresAt = registration.expiresAt - 23 * 60 * 60_000;
        if (operation?.status === 'ready' && expiresAt > Date.now()) return operation;
        if (expiresAt <= Date.now()) return this.refund(owner, id);
        const calls = await licenseCalls(chain, getAddress(owner),
          { id, shopId: shop.id, pitch: shop.pitch!, slug: shop.slug, expiresAt });
        if (calls.length) return saveWalletTicket(this.store, owner, { type: 'license', id, name: shop.name, pitch: shop.pitch! },
          calls, expiresAt);
      }
      throw new OperationPending('The license escrow payment is awaiting its Sepolia receipt.');
    }
    const { vault, pitch, label, agent, refundAfter, fee } = payment.args;
    if (pitch !== shop.pitch || label !== onchainId(shop.slug) || agent !== guildAgent(shop.id).address || fee !== townUnits(10)) {
      throw new ProviderFailure('The license event does not match this shop, pitch, or signing identity.', 'denied');
    }
    const escrowHash = payment.transactionHash;
    const escrowReceipt = guildReceipt(escrowHash);
    writeGuildSettlement(this.store, owner, id, { status: 'pending', hash: escrowHash, message: 'The fee is in escrow. Verifying the shop’s ENS identities.',
      receipts: [escrowReceipt] }, (book) => {
      const current = ownedRegistration(guildJournal(book, 'testnet'), owner, id);
      current.expiresAt = Number(refundAfter) * 1_000;
      if (payment.blockNumber !== null) markGuildProof(book, owner, id, escrowHash, payment.blockNumber);
    });
    const [vaultOwner, vaultAgent] = await Promise.all([
      chain.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'owner' }),
      chain.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' }),
    ]);
    if (vaultOwner !== getAddress(owner) || vaultAgent !== agent) throw new ProviderFailure('The escrow vault roles could not be verified.');
    if ((await chain.publicClient.getBlock()).timestamp >= refundAfter) throw new MarketError('The escrow window ended. Reclaim your fee at the registrar.');
    return guildBackground(this.journal, `license:${id}`, async (context) => {
      const operator = await this.operator(chain);
      const finalizing = context.stepState('license:finalize:hash')?.receipt || context.stepState('license:finalize')?.receipt;
      if (!finalizing) await requireUniqueGuildIdentity(chain, getAddress(owner), label, onchainId(id));
      const names = await publishGuildNames(context, { parent: chain.parent, id: shop.id, slug: shop.slug, vault, signer: agent },
        guildSignerTransaction.bind(null, this.journal));
      await initializeClerkGas(this.journal, context, operator, agent);
      if (!finalizing) await requireUniqueGuildIdentity(chain, getAddress(owner), label, onchainId(id));
      const { receipt } = await guildSignerTransaction(this.journal, context, operator, 'license:finalize', {
        to: chain.registrar, data: encodeFunctionData({ abi: registrarAbi, functionName: 'finalizeLicense',
          args: [onchainId(id), names.proof] }),
      });
      const event = parseEventLogs({ abi: registrarAbi, eventName: 'LicenseFinalized', logs: receipt.logs, strict: true })
        .find((log) => log.address.toLowerCase() === chain.registrar.toLowerCase() && log.args.licenseId === onchainId(id)
          && log.args.vault === vault && log.args.ensProof === names.proof);
      if (!event) throw new ProviderFailure('The registrar receipt did not activate this license.');
      const receipts = [escrowReceipt, ...(names.receipt ? [names.receipt] : []), guildReceipt(receipt.transactionHash)];
      return writeGuildSettlement(this.store, owner, id, { status: 'confirmed', hash: escrowHash, receipts,
        message: 'Your licensed stall and its clerk are registered.' }, (book) => {
        activateRegistration(book, 'testnet', owner, id, { ens: names.ens, clerkEns: names.clerkEns, vault, signer: agent, receipts });
      });
    });
  }

  async refund(owner: string, id: string) {
    const { registration, operation, shop } = this.load(owner, id);
    if (registration.phase !== 'pending') throw new MarketError('Only pending registrations may be refunded.');
    const chain = await guildChain(shop?.pitch ?? undefined);
    const safe = await chain.publicClient.getBlock({ blockTag: 'safe' });
    const current = await chain.publicClient.readContract({ address: chain.registrar, abi: registrarAbi,
      functionName: 'ownerLicense', args: [getAddress(owner)], blockNumber: safe.number });
    const paymentUntil = operation?.expiresAt ?? registration.expiresAt - 23 * 60 * 60_000;
    if (current === zeroHash && !operation?.hash && Number(safe.timestamp) * 1_000 >= paymentUntil) {
      return writeGuildSettlement(this.store, owner, id, { status: 'failed', message: 'The unpaid reservation expired. The pitch is free.' },
        (book) => { refundRegistration(book, owner, id, registration.expiresAt); });
    }
    if (Number(safe.timestamp) * 1_000 < registration.expiresAt) throw new MarketError('Wait until Sepolia confirms the end of the escrow window.');
    if (current !== onchainId(id)) throw new MarketError('No fee remains in escrow under this license.');
    return saveWalletTicket(this.store, owner, { type: 'refund', id: refundId(id), licenseId: id }, [
      walletCall(chain.registrar, encodeFunctionData({ abi: registrarAbi, functionName: 'refundLicense', args: [onchainId(id)] }),
        'Reclaim the 10 GLASS license escrow'),
    ]);
  }

  completeRefund(owner: string, id: string, actionId: string, receipt: Awaited<ReturnType<Chain['publicClient']['getTransactionReceipt']>>) {
    const { shop } = this.load(owner, id);
    if (!shop) throw new MarketError('This shop no longer has a pending license.');
    const refund = parseEventLogs({ abi: registrarAbi, eventName: 'LicenseRefunded', logs: receipt.logs, strict: true })
      .find(({ address, args }) => address.toLowerCase() === receipt.to?.toLowerCase() &&
        args.licenseId === onchainId(id) && args.owner === getAddress(owner) && args.fee === townUnits(10));
    if (!refund) throw new ProviderFailure('The receipt does not return this license fee.');
    return writeGuildSettlement(this.store, owner, actionId, {
      status: 'confirmed', hash: receipt.transactionHash, receipts: [guildReceipt(receipt.transactionHash)], message: 'The license fee returned to your wallet.',
    }, (book) => {
      markGuildProof(book, owner, actionId, receipt.transactionHash, receipt.blockNumber);
      refundRegistration(book, owner, id);
      const previous = book.operations[id]?.settlement;
      if (previous) Object.assign(previous, { status: 'failed', message: 'License refunded.' });
    });
  }

  async operator(chain: Chain) {
    const signer = await sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET');
    if (chain.operator !== signer.account.address) throw new ProviderFailure('Configure the registered Guild operator signer.');
    return signer;
  }
}

export async function initializeClerkGas(journal: OperationStore, context: ProviderContext, operator: SepoliaSigner, clerk: Address) {
  if (context.stepState('clerk:gas') || await operator.publicClient.getBalance({ address: clerk }) < 500_000_000_000_000n) {
    await guildSignerTransaction(journal, context, operator, 'clerk:gas', { to: clerk, data: '0x', value: 1_000_000_000_000_000n });
  }
}
