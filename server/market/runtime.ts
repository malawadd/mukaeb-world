import { isAddress, formatUnits } from 'viem';
import { marketDefinition, type MarketCommand, type MarketHex, type MarketMode, type MarketResponse, type MarketStation } from '../../src/market/protocol';
import { codexDialogue } from '../integrations/model';
import type { OperationStore } from '../integrations/store';
import { bankBalances, bankReadiness } from './bank';
import { assignClerk, claimStall, deliver, listItem, MarketError, offerSale, snapshot } from './book';
import { marketWorkerReadiness } from './hedera';
import { MarketSettlements } from './settlements';
import type { MarketStore } from './store';
import { MarketWorker } from './worker';

type Session = ReturnType<MarketStore['session']>['session'];
type Readiness = Awaited<ReturnType<typeof bankReadiness>>;
type Reply = Omit<MarketResponse, 'state'>;

export class MarketRuntime {
  readonly #settlements: MarketSettlements;
  readonly #worker: MarketWorker;
  #bank: { expires: number; result: Promise<Readiness> } | null = null;
  #speaking = false;

  constructor(readonly store: MarketStore, journal: OperationStore, readonly options: { testnet: boolean; origin: string }) {
    this.#settlements = new MarketSettlements(store);
    this.#worker = new MarketWorker(store, journal, options.testnet);
  }

  private readiness() {
    if (!this.options.testnet) return Promise.resolve({ live: false, reason: 'Start the Lab with --testnet for on-chain trading.' });
    if (!this.#bank || this.#bank.expires < Date.now()) this.#bank = { expires: Date.now() + 12_000, result: bankReadiness() };
    return this.#bank.result;
  }

  private async state(session: Session, mode: MarketMode) {
    const wallet = mode === 'testnet' ? session.wallet : null;
    const identity = wallet ?? `fixture:${session.key}`;
    const state = this.store.change(mode, (book) => snapshot(book, identity, mode, wallet));
    const bank = await this.readiness();
    state.live = { bank: bank.live, checkout: 'checkout' in bank && Boolean(bank.checkout),
      worker: this.options.testnet && marketWorkerReadiness(), pools: 'pools' in bank ? bank.pools ?? [] : [],
      reason: 'reason' in bank ? bank.reason : undefined };
    if (mode === 'testnet') {
      const balance = wallet && state.live.bank ? await bankBalances(wallet).catch(() => null) : null;
      state.balances = balance ? { WIND: formatUnits(BigInt(balance.wind), 6), GLASS: formatUnits(BigInt(balance.glass), 6) }
        : { WIND: '—', GLASS: '—' };
    }
    return state;
  }

  async handle(session: Session, mode: MarketMode, command: MarketCommand): Promise<MarketResponse> {
    if (mode === 'testnet' && !this.options.testnet) throw new MarketError('The market is in fixture mode.');
    let result: Reply = {};
    if (command.type === 'challenge') {
      if (mode !== 'testnet') throw new MarketError('Wallet sign-in is for testnet trades.');
      result.challenge = this.store.challenge(session, command.address, this.options.origin);
    } else if (command.type === 'authenticate') {
      if (mode !== 'testnet') throw new MarketError('Wallet sign-in is for testnet trades.');
      await this.store.authenticate(session, command.challengeId, command.signature);
    } else if (command.type === 'disconnect') this.store.disconnect(session);
    else if (command.type === 'talk') {
      const current = await this.state(session, mode);
      return { state: current, message: await this.dialogue(current, command.station, command.message, mode) };
    } else if (command.type !== 'snapshot') {
      if (mode === 'testnet' && !session.wallet) throw new MarketError('Connect and sign in with your Sepolia wallet first.');
      const owner = mode === 'testnet' ? session.wallet! : `fixture:${session.key}`;
      result = await this.command(mode, owner, command);
    }
    return { ...result, state: await this.state(session, mode) };
  }

  private async command(mode: MarketMode, owner: string, command: MarketCommand): Promise<Reply> {
    switch (command.type) {
      case 'restock': return { settlement: await this.#worker.restock(mode, owner, command.id) };
      case 'quote': return { quote: await this.#settlements.quote(mode, owner, command.pool, command.from, command.amount) };
      case 'exchange': return { settlement: await this.#settlements.exchange(mode, owner, command.quoteId) };
      case 'buy': return { settlement: await this.#settlements.buy(mode, owner, command.offerId) };
      case 'receipt':
        if (mode !== 'testnet') throw new MarketError('Testnet evidence requires a testnet order.');
        return { settlement: await this.#settlements.receipt(owner, command.id, command.hash) };
      case 'offer': {
        if (mode === 'testnet') await this.#settlements.releaseExpired();
        let seller = `fixture:${command.station}`;
        if (mode === 'testnet') {
          const bank = await this.readiness();
          if (!('checkout' in bank) || !bank.checkout || !bank.treasury) throw new MarketError('The testnet checkout is awaiting deployment.');
          const named = command.station === 'glasswind' ? process.env.MARKET_GLASSWIND_SELLER : process.env.MARKET_WINDSCAR_SELLER;
          if (named && !isAddress(named)) throw new MarketError('The merchant payment account is invalid.');
          seller = (named || bank.treasury).toLowerCase();
        }
        return this.store.change(mode, (book) => {
          const { id, item, coin, price, expiresAt, seller: recipient } = offerSale(book, owner, command.station, seller);
          return { offer: { id, item, coin, price, expiresAt, seller: recipient } };
        });
      }
      case 'claim-stall': return this.store.change(mode, (book) => {
        claimStall(book, owner); return { message: 'The stall is yours. Bring a good to list.' };
      });
      case 'list-item': return this.store.change(mode, (book) => {
        listItem(book, owner, mode, command.item, command.price);
        return { message: `${marketDefinition.goods[command.item].name} is listed for ${command.price} Glasswind Seals.` };
      });
      case 'assign-clerk': return this.store.change(mode, (book) => {
        assignClerk(book, owner); return { message: 'The clerk is ready to speak with shoppers.' };
      });
      case 'deliver': return this.store.change(mode, (book) => ({ message: deliver(book, owner, mode) }));
      default: throw new MarketError('The market did not recognize this action.');
    }
  }

  private async dialogue(state: MarketResponse['state'], station: MarketStation, words: string, mode: MarketMode) {
    const askingPrice = /price|cost|how much|offer/.test(words.toLowerCase());
    let line: string;
    switch (station) {
      case 'glasswind':
        line = !state.stock['storm-filter'] ? 'The storm emptied the shelf. Ask my quartermaster to source a filter.'
          : askingPrice ? 'A storm filter is five Glasswind Seals. The teller will exchange Windscar Marks.'
            : 'I have a storm filter ready. It will get the caravan through the dust.';
        break;
      case 'windscar':
        line = 'The salt carts came in before the wind. A crate here costs four Windscar Marks.';
        break;
      case 'stall':
        line = state.stall?.clerk && state.stall.item ? `I can offer the ${marketDefinition.goods[state.stall.item].name.toLowerCase()} for ${state.stall.price} Glasswind Seals.`
          : 'This stall needs a keeper, a listed good, and someone to answer shoppers.';
        break;
      case 'bank':
        return 'I exchange Windscar Marks and Glasswind Seals. Ask for today’s rate before signing.';
      case 'rack':
        return state.delivered ? 'The filter is fitted. The caravan has a clear way out.' : 'The driver needs one storm filter before the caravan can leave.';
    }
    if (mode === 'fixture' || process.env.MUKAEB_LAB_CODEX === '0' || this.#speaking) return line;
    this.#speaking = true;
    try {
      const beat = `One greeting for a market merchant. The only known facts are: ${line}`;
      const answer = await codexDialogue.respond('hedera', { beat }).catch(() => ({} as { text?: string }));
      return answer.text ? `${answer.text} ${line}` : line;
    } finally { this.#speaking = false; }
  }
}
