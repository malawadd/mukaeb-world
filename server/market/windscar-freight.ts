import { randomUUID } from 'node:crypto';
import type { WindscarFreightAction, WindscarFreightReceipt, WindscarFreightSnapshot, WindscarShipment } from '../../src/market/protocol';
import { coins, MarketError, player, reserved, unit, type MarketBook } from './book';
import { guildJournal } from './guild-book';
import { event } from './world-routes';

const fundedShipments = 8;
const payout = 3;
const stages = ['accepted', 'packed', 'weighed', 'received'] as const;
const steps = { pack: 'packed', weigh: 'weighed', receive: 'received' } as const;

export type WindscarProcurement = { available: number; shipments: Record<string, WindscarShipment> };

function receipt(id: string): WindscarFreightReceipt {
  return { id, payout, currency: 'WIND', stockAdded: 1 };
}

export function freightSnapshot(book: MarketBook, owner: string, previousReceipt?: WindscarFreightReceipt): WindscarFreightSnapshot {
  const procurement = book.windscarFreight;
  const shipment = procurement?.shipments[owner] ?? null;
  return {
    shipment,
    receipt: previousReceipt ?? (shipment?.stage === 'received' ? receipt(shipment.id) : null),
    available: procurement?.available ?? fundedShipments,
    stock: Math.max(0, book.stock['salt-crate'] - reserved(book, 'windscar')),
    wind: coins(player(book, owner, 'fixture').coins.WIND),
  };
}

export function updateWindscarFreight(
  book: MarketBook, owner: string, action: Exclude<WindscarFreightAction, { type: 'status' }>,
): WindscarFreightSnapshot {
  const procurement = book.windscarFreight ??= { available: fundedShipments, shipments: {} };
  const shipment = procurement.shipments[owner];
  if (action.type === 'accept') {
    const terminal = shipment?.stage === 'received' || shipment?.stage === 'cancelled';
    if (shipment && (!terminal || shipment.id !== action.after)) return freightSnapshot(book, owner);
    if (!shipment && action.after) throw new MarketError('Refresh the market board before accepting a shipment.');
    if (procurement.available < 1) throw new MarketError('The provisioner has no funded salt shipments available.');
    procurement.available--;
    procurement.shipments[owner] = { id: randomUUID(), stage: 'accepted' };
    return freightSnapshot(book, owner);
  }
  const prior = book.operations[action.id];
  if (action.type === 'receive' && prior?.owner === owner && prior.settlement.kind === 'freight') {
    return freightSnapshot(book, owner, receipt(action.id));
  }
  if (!shipment || shipment.id !== action.id) throw new MarketError('This salt shipment is unavailable for this market session.');
  if (action.type === 'cancel') {
    if (shipment.stage === 'received') throw new MarketError('This salt shipment has already been received.');
    if (shipment.stage !== 'cancelled') {
      shipment.stage = 'cancelled';
      procurement.available++;
    }
    return freightSnapshot(book, owner);
  }
  if (shipment.stage === 'cancelled') throw new MarketError('This salt shipment was cancelled.');
  const next = steps[action.type];
  const current = stages.indexOf(shipment.stage);
  const target = stages.indexOf(next);
  if (current >= target) return freightSnapshot(book, owner);
  if (target !== current + 1) throw new MarketError('Finish the previous freight stop first.');
  shipment.stage = next;
  if (next === 'received') {
    const at = Date.now();
    const guild = guildJournal(book, 'fixture', at);
    if (guild.fills[shipment.id]) throw new MarketError('That shipment receipt has already been recorded.');
    guild.fills[shipment.id] = { id: shipment.id, orderId: 'windscar-freight', shopId: 'windscar', side: 'bid',
      buyerShopId: 'windscar', item: 'salt-crate', quantity: 1, coin: 'WIND', price: payout, at };
    if (book.world) {
      book.world.routes['salt-crate'].delivered++;
      book.world.routes['salt-crate'].arrival = at;
      event(book.world, at, 'salt-crate', 'arrived', 1, 'A traveler delivered a crate from Glasswind Flats through East Waystation.', shipment.id);
    }
    book.stock['salt-crate']++;
    player(book, owner, 'fixture').coins.WIND += payout * unit;
    book.operations[shipment.id] = { owner, settlement: {
      id: shipment.id, kind: 'freight', status: 'confirmed', message: 'The provisioner received one salt crate and paid you 3 WIND.',
    } };
  }
  return freightSnapshot(book, owner);
}
