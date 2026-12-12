import type { GuildCommand, GuildShop } from '../../src/market/guildProtocol';
import { guildOpenWards, guildWardName, guildWardOf } from '../../src/market/guildPitches';
import type { MarketMode } from '../../src/market/protocol';
import { MarketError, player, reserved, type MarketBook } from './book';
import { day, guildJournal, guildLicenseFee, newShop, requestOnce, type GuildJournal } from './guild-book';
import { moveStock } from './guild-inventory';

type License = Extract<GuildCommand, { type: 'license' }>;
type Identity = Pick<GuildShop, 'ens' | 'clerkEns' | 'vault' | 'signer' | 'receipts'>;

function pitchLocation(pitch: number) { return `${guildWardName(guildWardOf(pitch))} · Pitch ${pitch}`; }

function requireOpenWard(guild: GuildJournal, pitch: number) {
  if (!Number.isInteger(pitch) || pitch < 1 || !guildOpenWards(Object.values(guild.shops)).includes(guildWardOf(pitch))) {
    throw new MarketError('Choose a pitch in an open Guild ward.');
  }
}

export function stageRegistration(book: MarketBook, mode: MarketMode, owner: string,
  action: Omit<License, 'type'>, now = Date.now()) {
  const guild = guildJournal(book, mode, now);
  syncLegacyStall(book, guild);
  const name = action.name.trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (name.length < 3 || name.length > 40 || slug.length < 3 || slug.length > 40 || /[\u0000-\u001f]/.test(name)) {
    throw new MarketError('Give the shop a short name with at least three letters or numbers.');
  }
  if (!requestOnce(guild, owner, action.id, { type: 'license', name, pitch: action.pitch })) {
    return ownedRegistration(guild, owner, action.id);
  }
  requireOpenWard(guild, action.pitch);
  const entries = Object.values(guild.shops);
  const prior = entries.find((shop) => shop.owner === owner);
  if (prior) throw new MarketError(prior.status === 'pending' ? 'Resume your existing registration at the desk.'
    : 'This owner already has a licensed stall.');
  if (entries.some((shop) => shop.pitch === action.pitch)) throw new MarketError('That pitch has already been taken.');
  if (entries.some((shop) => shop.slug === slug)) throw new MarketError('That shop name is already registered.');
  if (mode === 'fixture') {
    const purse = player(book, owner, mode).coins;
    if (purse.GLASS < guildLicenseFee) throw new MarketError('Exchange 10 GLASS to cover the license.');
    purse.GLASS -= guildLicenseFee;
  }
  const shopId = action.id;
  const registration = { id: action.id, owner, shopId, expiresAt: now + day, phase: 'pending' as const };
  guild.registrations[action.id] = registration;
  guild.shops[shopId] = newShop({ id: shopId, owner, name, slug, agent: `${name} Clerk`, pitch: action.pitch,
    location: pitchLocation(action.pitch), status: 'pending' });
  return registration;
}

export function ownedRegistration(guild: GuildJournal, owner: string, id: string) {
  const registration = guild.registrations[id];
  if (registration?.owner !== owner) throw new MarketError('The registration belongs to another wallet.');
  return registration;
}

export function activateRegistration(book: MarketBook, mode: MarketMode, owner: string, id: string, identity?: Identity) {
  const guild = guildJournal(book, mode);
  const registration = ownedRegistration(guild, owner, id);
  if (registration.phase === 'refunded') throw new MarketError('This registration was refunded.');
  const shop = guild.shops[registration.shopId];
  if (registration.phase === 'active') return shop;
  if (mode === 'testnet' && !(identity?.vault && identity.ens && identity.clerkEns && identity.signer && identity.receipts?.length)) {
    throw new MarketError('The live vault, both ENS records, and registration receipt must verify first.');
  }
  Object.assign(shop, identity, { status: 'active' });
  registration.phase = 'active';
  return shop;
}

export function refundRegistration(book: MarketBook, owner: string, id: string, now = Date.now()) {
  const guild = guildJournal(book, 'testnet', now);
  const registration = ownedRegistration(guild, owner, id);
  if (registration.phase === 'active') throw new MarketError('This shop is already registered.');
  if (now < registration.expiresAt) throw new MarketError('The 24-hour registration window is still open.');
  registration.phase = 'refunded';
  delete guild.shops[registration.shopId];
  return registration;
}

export function syncLegacyStall(book: MarketBook, guild: GuildJournal) {
  if (!book.stall || guild.shops['legacy-stall']) return;
  if (Object.values(guild.shops).some((shop) => shop.owner === book.stall?.owner)) return;
  guild.shops['legacy-stall'] = newShop({ id: 'legacy-stall', name: 'Caravan Stall', slug: 'caravan-stall',
    agent: 'Caravan Clerk', owner: book.stall.owner, pitch: null, location: 'Caravan Stall', status: 'active', legacy: true });
}

export function stageLegacyMigration(book: MarketBook, mode: MarketMode, owner: string, id: string, pitch: number, now = Date.now()) {
  const guild = guildJournal(book, mode, now);
  syncLegacyStall(book, guild);
  const shop = guild.shops['legacy-stall'];
  if (!shop?.legacy || shop.owner !== owner || book.stall?.owner !== owner) throw new MarketError('Only the existing stall owner can migrate it.');
  if (!requestOnce(guild, owner, id, { type: 'migrate', pitch })) return { shop, registration: ownedRegistration(guild, owner, id) };
  requireOpenWard(guild, pitch);
  if (shop.registrationId || shop.vault) throw new MarketError('Resume the existing stall migration at the registrar.');
  if (Object.values(guild.shops).some((entry) => entry.pitch === pitch)) throw new MarketError('That pitch has already been taken.');
  const registration = { id, owner, shopId: shop.id, expiresAt: now + day, phase: 'pending' as const };
  guild.registrations[id] = registration;
  Object.assign(shop, { registrationId: id, pitch, status: 'pending' });
  return { shop, registration };
}

export function completeLegacyMigration(book: MarketBook, mode: MarketMode, owner: string, id: string, identity?: Identity,
  now = Date.now()) {
  const shop = activateRegistration(book, mode, owner, id, identity);
  if (!shop.legacy || shop.pitch === null) throw new MarketError('The stall does not have a migration pitch.');
  shop.location = pitchLocation(shop.pitch);
  transferLegacyStock(book, mode, now);
  return shop;
}

export function transferLegacyStock(book: MarketBook, mode: MarketMode, now: number) {
  const guild = guildJournal(book, mode, now);
  const shop = guild.shops['legacy-stall'];
  const stall = book.stall;
  if (!shop?.registrationId || shop.status !== 'active' || !stall?.item || reserved(book, 'stall', now)) return;
  moveStock(shop.stock, stall.item, 1);
  if (stall.clerk && stall.price) {
    const id = `${shop.registrationId}-legacy-item`;
    // A legacy listing already had owner approval at this price.
    guild.orders[id] ??= { id, shopId: shop.id, item: stall.item, side: 'ask', coin: 'GLASS', price: stall.price,
      quantity: 1, remaining: 1, available: 1, expiresAt: now + day };
  }
  Object.assign(stall, { item: null, price: null });
}

export function clearLegacyMigration(book: MarketBook, owner: string, id: string) {
  const guild = guildJournal(book, 'testnet');
  const registration = ownedRegistration(guild, owner, id);
  const shop = guild.shops[registration.shopId];
  if (!shop?.legacy || shop.registrationId !== id || registration.phase !== 'pending') throw new MarketError('This migration cannot be reset.');
  registration.phase = 'refunded';
  Object.assign(shop, { status: 'active', pitch: null, registrationId: undefined, location: 'Caravan Stall' });
}
