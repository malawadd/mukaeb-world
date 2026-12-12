import { encodeFunctionData, zeroAddress, type Address, type Hex } from 'viem';
import type { GuildCommand } from '../../src/market/guildProtocol';
import type { MarketSettlement } from '../../src/market/protocol';
import { OperationPending, ProviderFailure, type ProviderContext } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { MarketError, recordBalanceBlock } from './book';
import { bidAbi, bidAgent, bidOperator, bidTerms, guildSignerTransaction, verifiedVault, verifyBidFilled, verifyBidFunded,
  verifyBidReleased, type Chain } from './guild-bid-chain';
import { guildJournal, ownedShop } from './guild-book';
import { guildChain, onchainId, tokenFor, townUnits, vaultAbi } from './guild-chain';
import { confirmGuildFill, issueGuildFill, ownedGuildFill, releaseGuildFill } from './guild-fills';
import { guildBackground, guildReceipt, markGuildProof, writeGuildSettlement } from './guild-operations';
import { cancelGuildOrder, confirmGuildBid, confirmGuildCancel, orderLife, postGuildOrder } from './guild-orders';
import { syncGuildVault } from './guild-runtime';
import { shiftUnavailable } from './guild-payroll';
import { guildVaultSnapshot } from './guild-vault-state';
import type { MarketStore } from './store';

type Post = Extract<GuildCommand, { type: 'list' | 'bid' }>;
type Cancel = Extract<GuildCommand, { type: 'cancel' }>;

export class GuildBidLive {
  constructor(readonly store: MarketStore, readonly journal: OperationStore) {}

  private checkUnsentShift(context: ProviderContext, step: string, shopId: string) {
    if (context.stepState(step)) return;
    const reason = this.store.read('testnet', (book) => {
      const shop = book.guild?.shops[shopId];
      return shop ? shiftUnavailable(shop, Date.now()) : 'The employer’s stall closed.';
    });
    if (reason) throw new ProviderFailure(reason, 'failed');
  }

  private async run(owner: string, id: string, step: string, message: string,
    send: (context: ProviderContext) => Promise<MarketSettlement>, failed?: () => void) {
    const previous = writeGuildSettlement(this.store, owner, id, { status: 'pending', message });
    if (previous.status === 'confirmed') return previous;
    const backgroundKey = `${step}:${id}`;
    try {
      return await guildBackground(this.journal, backgroundKey, send);
    } catch (error) {
      if (!(error instanceof ProviderFailure) && !(error instanceof OperationPending)) throw error;
      const status = error instanceof ProviderFailure && error.status === 'failed' ? 'failed' : 'pending';
      if (status === 'failed') failed?.();
      const hash = this.journal.stepState(`guild:${backgroundKey}`, `${step}:hash`)?.receipt?.reference as Hex | undefined;
      return writeGuildSettlement(this.store, owner, id, { status, message: error.message,
        receipts: hash ? [guildReceipt(hash)] : undefined });
    }
  }

  async bid(owner: string, action: Post, chain?: Chain, deadlineOverride = Infinity) {
    if (action.type !== 'bid') throw new MarketError('Choose a buy order to reserve treasury funds.');
    const network = chain ?? await guildChain();
    const { shop, retry } = this.store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const shop = ownedShop(guild, owner);
      return { shop, retry: guild.orders[action.id]?.shopId === shop.id };
    });
    const vault = await verifiedVault(network, shop);
    const token = tokenFor(network.market.tokens, action.coin);
    const { funds, block, authority } = await guildVaultSnapshot(network.publicClient, vault, network.market.tokens);
    const now = Date.now();
    if (!retry) {
      if (authority.paused || authority.deadlines[action.coin] <= now) {
        throw new MarketError('Approve an active clerk spending mandate for this currency before posting a Testnet bid.');
      }
      const ceiling = await network.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'itemLimits',
        args: [token, onchainId(action.item)], blockNumber: block });
      if (ceiling < townUnits(action.price)) throw new MarketError('The Sepolia vault requires a higher approved item price for this bid.');
    }
    const order = this.store.change('testnet', (book) => {
      syncGuildVault(book, owner, funds, block, authority);
      return postGuildOrder(book, 'testnet', owner, action, now, Math.min(authority.deadlines[action.coin], now + orderLife, deadlineOverride));
    });
    if (order.closed) throw new MarketError('That bid is already closed.');
    const terms = bidTerms(network, order);
    const { id } = order;
    return this.run(owner, id, 'reserve', 'The clerk is reserving exact funds for this bid.', async (context) => {
      const signer = await bidAgent(network, shop, vault);
      if (!order.manual) this.checkUnsentShift(context, 'reserve', shop.id);
      const data = encodeFunctionData({ abi: vaultAbi, functionName: 'reserveBid',
        args: [terms.bidId, terms.item, terms.token, order.quantity, terms.price, terms.expiresAt] });
      const { receipt } = await guildSignerTransaction(this.journal, context, signer, 'reserve', { to: vault, data });
      verifyBidFunded(receipt, vault, terms, order.quantity);
      const next = await guildVaultSnapshot(network.publicClient, vault, network.market.tokens, receipt.blockNumber).catch(() => null);
      const hash = receipt.transactionHash;
      return writeGuildSettlement(this.store, owner, id, { status: 'confirmed', hash, receipts: [guildReceipt(hash)],
        message: 'The clerk reserved testnet funds. The bid is on the board.' }, (book) => {
        markGuildProof(book, owner, id, hash, receipt.blockNumber);
        confirmGuildBid(book, owner, id, receipt.blockNumber);
        if (next) syncGuildVault(book, owner, next.funds, next.block, next.authority);
      });
    }, () => this.store.change('testnet', (book) => {
      const bid = book.guild?.orders[id];
      if (bid?.pending) bid.closed = true;
    }));
  }

  async fill(owner: string, id: string, network: Chain) {
    const prepared = this.store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const current = ownedGuildFill(guild, owner, id);
      if (current.order.side !== 'bid') throw new MarketError('This is a wallet-paid sale.');
      return { ...current, actorShop: current.reservation.actorShopId ? guild.shops[current.reservation.actorShopId] : null };
    });
    const { order, shop, actorShop, reservation } = prepared;
    const vault = await verifiedVault(network, shop);
    const recipient = actorShop ? await verifiedVault(network, actorShop) : owner as Address;
    const terms = bidTerms(network, order);
    if (reservation.payment && reservation.payment.recipient.toLowerCase() !== recipient.toLowerCase()) {
      throw new ProviderFailure('The registered payout vault changed. Reconcile the original delivery.', 'denied');
    }
    if (reservation.phase === 'expired') throw new MarketError('This materials reservation expired.');
    if (reservation.phase === 'issued' && reservation.expiresAt <= Date.now()) {
      const safe = await network.publicClient.getBlock({ blockTag: 'safe' });
      if (safe.timestamp > terms.expiresAt) {
        const isPaid = await network.publicClient.readContract({ address: vault, abi: bidAbi, functionName: 'paid',
          args: [onchainId(id)], blockNumber: safe.number });
        if (!isPaid) return writeGuildSettlement(this.store, owner, id, { status: 'failed', message: 'The unpaid bid fill expired. Your goods were returned.' },
          (book) => { releaseGuildFill(book, owner, id); });
      }
    }
    this.store.change('testnet', (book) => issueGuildFill(book, owner, id, recipient));
    return this.run(owner, id, 'delivery', 'The Guild is verifying delivery and settling the funded bid.', async (context) => {
      const signer = await bidOperator(network);
      // Matching settles two existing commitments. Only a new clerk delivery needs a shift.
      if (actorShop && !reservation.matchedAskId) this.checkUnsentShift(context, 'delivery', actorShop.id);
      if (reservation.matchedAskId && !context.stepState('delivery')) {
        const blocked = this.store.read('testnet', (book) => {
          const current = ownedGuildFill(book.guild!, owner, id);
          return current.order.closed || current.order.releaseId || current.order.expiresAt <= Date.now()
            || current.shop.mandate.paused || current.shop.vaultAuthority?.paused || current.reservation.phase !== 'issued';
        });
        if (blocked) throw new ProviderFailure('The bid closed or paused before this delivery was submitted.', 'failed');
      }
      const data = encodeFunctionData({ abi: vaultAbi, functionName: 'fillBid',
        args: [terms.bidId, onchainId(id), recipient, reservation.quantity] });
      const { receipt } = await guildSignerTransaction(this.journal, context, signer, 'delivery', { to: vault, data });
      verifyBidFilled(receipt, vault, terms, id, recipient, reservation.quantity, order.quantity);
      const next = await guildVaultSnapshot(network.publicClient, vault, network.market.tokens, receipt.blockNumber).catch(() => null);
      const hash = receipt.transactionHash;
      const proof = guildReceipt(hash);
      return writeGuildSettlement(this.store, owner, id, { status: 'confirmed', hash, receipts: [proof],
        message: 'The materials changed hands and the vault paid the seller.' }, (book) => {
        recordBalanceBlock(book, owner, receipt.blockNumber);
        confirmGuildFill(book, 'testnet', owner, id, proof);
        if (next) syncGuildVault(book, shop.owner, next.funds, next.block, next.authority);
      });
    }, () => this.store.change('testnet', (book) => { releaseGuildFill(book, owner, id, Date.now(), true); }));
  }

  async cancel(owner: string, action: Cancel, chain?: Chain, expiryOnly = false) {
    const loaded = this.store.change('testnet', (book) => {
      const order = cancelGuildOrder(book, 'testnet', owner, action);
      return { order, shop: ownedShop(guildJournal(book, 'testnet'), owner) };
    });
    const { order, shop } = loaded;
    if (!order.releaseId) return writeGuildSettlement(this.store, owner, action.id,
      { status: 'confirmed', message: 'The order was closed.' });
    const network = chain ?? await guildChain();
    const vault = await verifiedVault(network, shop);
    const id = order.releaseId;
    const terms = bidTerms(network, order);
    const close = async (hash?: Hex, block?: bigint) => {
      const next = await guildVaultSnapshot(network.publicClient, vault, network.market.tokens, block).catch(() => null);
      return writeGuildSettlement(this.store, owner, id, {
        status: 'confirmed', message: 'The bid is closed and its unspent funds are available.', hash,
        receipts: hash ? [guildReceipt(hash)] : undefined,
      }, (book) => {
        if (hash && block !== undefined) markGuildProof(book, owner, id, hash, block);
        confirmGuildCancel(book, owner, order.id, id);
        if (next) syncGuildVault(book, owner, next.funds, next.block, next.authority);
      });
    };
    // The safe block can predate a just-deployed vault. Verified funded orders already have a mined proof.
    const checkpoint = await network.publicClient.getBlock({ blockTag: order.pending ? 'safe' : 'latest' });
    if (expiryOnly && checkpoint.timestamp < terms.expiresAt) throw new OperationPending('Waiting for Sepolia to confirm bid expiry.');
    const [, token, remaining] = await network.publicClient.readContract({ address: vault, abi: bidAbi, functionName: 'bids',
      args: [terms.bidId], blockNumber: checkpoint.number });
    if (token === zeroAddress && order.pending) {
      if (checkpoint.timestamp > terms.expiresAt) return close();
      throw new OperationPending('Reconcile the original reservation before releasing this bid.');
    }
    if (token === terms.token && remaining === 0) {
      const earliest = BigInt(order.fundedBlock ?? '0');
      for (let end = checkpoint.number; end > 0n && end >= earliest && checkpoint.number - end <= 6_000n;) {
        const start = end - earliest > 1_499n ? end - 1_499n : earliest;
        const [event] = await network.publicClient.getContractEvents({ address: vault, abi: bidAbi, eventName: 'BidReleased',
          args: { bidId: terms.bidId, token: terms.token }, fromBlock: start, toBlock: end, strict: true });
        if (event?.transactionHash && event.blockNumber !== null) {
          const receipt = await network.publicClient.getTransactionReceipt({ hash: event.transactionHash });
          verifyBidReleased(receipt, vault, terms, order.quantity);
          return close(event.transactionHash, event.blockNumber);
        }
        if (start === earliest) break;
        end = start - 1n;
      }
      return close();
    }
    return this.run(owner, id, 'release', 'The vault is releasing the bid’s unspent funds.', async (context) => {
      const priorSigner = context.stepState('release:actor')?.receipt?.reference;
      const canUseOperator = priorSigner ? priorSigner === 'operator' : checkpoint.timestamp >= terms.expiresAt;
      const signer = canUseOperator ? await bidOperator(network) : await bidAgent(network, shop, vault);
      await context.step('release:actor', async () => ({ kind: 'read', reference: canUseOperator ? 'operator' : 'clerk' }));
      const data = encodeFunctionData({ abi: vaultAbi, functionName: 'cancelBid', args: [terms.bidId] });
      const { receipt } = await guildSignerTransaction(this.journal, context, signer, 'release', { to: vault, data });
      verifyBidReleased(receipt, vault, terms, order.quantity);
      return close(receipt.transactionHash, receipt.blockNumber);
    });
  }
}
