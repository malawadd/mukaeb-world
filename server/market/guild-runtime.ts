import type { GuildCommand, GuildSnapshot } from '../../src/market/guildProtocol';
import { validGuildAppearance } from '../../src/market/guildPitches';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { MarketError, player, unit, type MarketBook } from './book';
import { approveGuildMandate, runGuildAgent } from './guild-agent';
import { guildCoins, guildJournal, ownedShop, requestOnce, type GuildVaultAuthority } from './guild-book';
import { confirmGuildFill, reserveGuildFill } from './guild-fills';
import { grantInventory, moveInventory, moveStock } from './guild-inventory';
import { cancelGuildOrder, postGuildOrder, reservedFunds } from './guild-orders';
import { readGuild } from './guild-read';
import { packGuildStall } from './guild-packing';
import { payPracticeClerk, setShiftPaused } from './guild-payroll';
import { activateRegistration, completeLegacyMigration, stageLegacyMigration, stageRegistration, syncLegacyStall } from './guild-registration';

type Transfer = Extract<GuildCommand, { type: 'fund' | 'withdraw' }>;

function transferPracticeFunds(book: MarketBook, owner: string, action: Transfer, now: number) {
  const guild = guildJournal(book, 'fixture', now);
  const shop = ownedShop(guild, owner);
  if (!requestOnce(guild, owner, action.id, action)) return;
  if (!Number.isSafeInteger(action.amount) || action.amount <= 0 || action.amount > 100) throw new MarketError('Use a whole-coin amount up to 100.');
  const reserve = reservedFunds(guild, shop.id, 'fixture', now)[action.coin];
  const purse = player(book, owner, 'fixture').coins;
  const amount = action.amount * unit;
  if (action.type === 'fund') {
    if (purse[action.coin] < amount) throw new MarketError('Your purse does not have enough of this currency.');
    purse[action.coin] -= amount;
    shop.funds[action.coin] += amount;
  } else {
    if (shop.funds[action.coin] - reserve < amount) throw new MarketError('That amount is reserved for buyers or unavailable.');
    shop.funds[action.coin] -= amount;
    purse[action.coin] += amount;
  }
}

export function syncGuildVault(book: MarketBook, owner: string, balances: Record<MarketCoin, bigint>, block: bigint, authority?: GuildVaultAuthority) {
  const guild = guildJournal(book, 'testnet');
  const shop = ownedShop(guild, owner);
  if (block < BigInt(shop.balanceBlock ?? '0')) return;
  for (const coin of guildCoins) {
    const value = Number(balances[coin]);
    if (!Number.isSafeInteger(value) || value < 0) throw new MarketError('The vault returned an invalid balance.');
    shop.funds[coin] = value;
  }
  shop.balanceBlock = block.toString();
  if (authority) shop.vaultAuthority = authority;
}

export function executeGuildAction(book: MarketBook, mode: MarketMode, owner: string, action: GuildCommand,
  now = Date.now()): string {
  const guild = guildJournal(book, mode, now);
  syncLegacyStall(book, guild);
  const type = action.type;
  if (mode === 'testnet' && !['freight', 'deposit', 'list', 'appearance', 'pause-shift', 'resume-shift', 'pack-stall', 'reopen-stall'].includes(type)) {
    throw new MarketError('This action needs the verified Guild testnet workflow.');
  }
  switch (type) {
    case 'pack-stall':
    case 'reopen-stall': return packGuildStall(book, mode, owner, action, now);
    case 'hire-clerk': return payPracticeClerk(book, owner, action, now);
    case 'pause-shift':
    case 'resume-shift': return setShiftPaused(book, mode, owner, action, now);
    case 'appearance': {
      const shop = ownedShop(guild, owner);
      if (!validGuildAppearance(action.decor, action.outfit)) throw new MarketError('Choose a listed decoration and outfit.');
      if (requestOnce(guild, owner, action.id, action)) shop.appearance = { decor: action.decor, outfit: action.outfit };
      return 'Your stall decoration and clerk outfit are saved.';
    }
    case 'license': {
      const registration = stageRegistration(book, mode, owner, action, now);
      activateRegistration(book, mode, owner, registration.id);
      return 'Your stall license is stamped. Visit your pitch to meet the clerk.';
    }
    case 'migrate': {
      stageLegacyMigration(book, mode, owner, action.id, action.pitch, now);
      completeLegacyMigration(book, mode, owner, action.id, undefined, now);
      return 'Your existing stall moved to its Guild pitch and kept its original license.';
    }
    case 'freight': {
      const granted = grantInventory(book, guild, owner, mode, `freight:${owner}`,
        { 'copper-ore': 12, 'rough-hide': 4, 'glass-sand': 6 });
      return granted ? 'Freight delivered. Copper ore, rough hide, and glass sand are in your bag.' : 'Your freight job is already logged.';
    }
    case 'deposit': {
      const shop = ownedShop(guild, owner);
      if (requestOnce(guild, owner, action.id, action)) {
        if (!Number.isSafeInteger(action.quantity) || action.quantity <= 0) throw new MarketError('Deposit a positive whole quantity.');
        moveInventory(book, guild, owner, mode, action.item, -action.quantity);
        moveStock(shop.stock, action.item, action.quantity);
      }
      return 'The clerk placed those goods in your stall stock.';
    }
    case 'fund':
    case 'withdraw':
      transferPracticeFunds(book, owner, action, now);
      return type === 'fund' ? 'Your stall treasury is funded.' : 'Available funds returned to your purse.';
    case 'mandate': {
      approveGuildMandate(book, mode, owner, action);
      return action.mandate.paused ? 'The clerk is paused.' : 'The clerk will follow your approved rules.';
    }
    case 'agent': {
      const { posted, filled } = runGuildAgent(book, mode, owner, action.id, now);
      if (filled) return 'The clerk fulfilled a funded buy order from your stall stock.';
      return posted ? `The clerk posted ${posted} ${posted === 1 ? 'order' : 'orders'}.` : 'The clerk has no new orders within the mandate.';
    }
    case 'list':
    case 'bid':
      postGuildOrder(book, mode, owner, action, now);
      return type === 'list' ? 'Stock is listed on the Guild board.' : 'Funds are reserved and the bid is on the Guild board.';
    case 'fill': {
      const { reservation } = reserveGuildFill(book, mode, owner, action, now);
      confirmGuildFill(book, mode, owner, reservation.id, undefined, now);
      return 'The Guild recorded the trade.';
    }
    case 'cancel':
      cancelGuildOrder(book, mode, owner, action);
      return 'The order is closed. Unspent funds and unreserved stock are available again.';
    case 'registration': return 'The Practice register already stamped your license.';
    case 'refund': throw new MarketError('Practice registrations settle at the desk.');
    case 'draft': throw new MarketError('Use the clerk’s review window to draft a mandate.');
    case 'preview-order': throw new MarketError('Preview the Guild price before posting an order.');
    case 'propose-sale':
    case 'post-sale-plan': throw new MarketError('Use the clerk’s market-price review for these listings.');
    case 'propose-goal':
    case 'start-goal':
    case 'pause-goal':
    case 'resume-goal': throw new MarketError('Use the clerk’s goal review window.');
    case 'freight-quote': throw new MarketError('Live freight quotes use the Guild service budget.');
  }
}

export function guildAction(book: MarketBook, mode: MarketMode, owner: string, action: GuildCommand,
  now = Date.now()): GuildSnapshot {
  executeGuildAction(book, mode, owner, action, now);
  return readGuild(book, mode, owner, now);
}

export { readGuild } from './guild-read';
