import { marketDefinition, marketDialogueLimits, type MarketCommand, type MarketMode } from '../../src/market/protocol';
import { validGuildCommand } from './guild-requests';
import { isMarketSpecialist } from '../../src/market/marketSpecialists';
import { guildCatalog } from '../../src/market/guildProtocol';
import { districtNames } from '../../src/free-roam/districts/model';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sellers = ['glasswind', 'windscar', 'stall'];
const simples = ['snapshot', 'claim-stall', 'assign-clerk', 'deliver', 'disconnect'];
const text = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const matches = (value: unknown, expression: RegExp) => typeof value === 'string' && expression.test(value);
const quantity = (value: unknown, max: number) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function keys(value: Record<string, unknown>, ...fields: string[]) {
  return Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));
}

function dialogueHistory(value: unknown) {
  return Array.isArray(value) && value.length <= marketDialogueLimits.history && value.every((turn: unknown) =>
    record(turn) && keys(turn, 'speaker', 'text') && (turn.speaker === 'player' || turn.speaker === 'merchant')
    && text(turn.text, marketDialogueLimits.text));
}

function windscarFreightAction(value: unknown) {
  if (!record(value)) return false;
  if (value.type === 'status') return keys(value, 'type');
  if (value.type === 'accept') return keys(value, 'type') || keys(value, 'type', 'after') && matches(value.after, uuid);
  return (value.type === 'pack' || value.type === 'weigh' || value.type === 'receive' || value.type === 'cancel')
    && keys(value, 'type', 'id') && matches(value.id, uuid);
}

function valid(command: Record<string, unknown>) {
  const { type } = command;
  if (typeof type !== 'string') return false;
  if (simples.includes(type)) return keys(command, 'type');
  switch (type) {
    case 'expedite-shipment':
      return keys(command, 'type', 'item', 'shipmentId', 'district') && matches(command.shipmentId, uuid)
        && typeof command.item === 'string' && Object.hasOwn(guildCatalog, command.item)
        && typeof command.district === 'string' && Object.hasOwn(districtNames, command.district);
    case 'guild': return keys(command, 'type', 'action') && validGuildCommand(command.action);
    case 'windscar-freight': return keys(command, 'type', 'action') && windscarFreightAction(command.action);
    case 'talk':
      return (keys(command, 'type', 'station', 'message')
        || keys(command, 'type', 'station', 'message', 'history') && dialogueHistory(command.history))
        && typeof command.station === 'string' && (Object.hasOwn(marketDefinition.positions, command.station) || isMarketSpecialist(command.station))
        && text(command.message, marketDialogueLimits.text);
    case 'restock':
    case 'claim-credit': return keys(command, 'type', 'id') && matches(command.id, uuid);
    case 'quote':
      return keys(command, 'type', 'pool', 'from', 'amount') && (command.pool === 'standard' || command.pool === 'guarded')
        && (command.from === 'WIND' || command.from === 'GLASS') && quantity(command.amount, 25);
    case 'exchange': return keys(command, 'type', 'quoteId') && matches(command.quoteId, uuid);
    case 'offer': return keys(command, 'type', 'station') && typeof command.station === 'string' && sellers.includes(command.station);
    case 'buy': return keys(command, 'type', 'offerId') && matches(command.offerId, uuid);
    case 'list-item':
      return keys(command, 'type', 'item', 'price') && typeof command.item === 'string'
        && Object.hasOwn(marketDefinition.goods, command.item) && quantity(command.price, 100);
    case 'receipt': return keys(command, 'type', 'id', 'hash') && matches(command.id, uuid) && matches(command.hash, /^0x[a-f0-9]{64}$/i);
    case 'challenge': return keys(command, 'type', 'address') && matches(command.address, /^0x[a-f0-9]{40}$/i);
    case 'authenticate':
      return keys(command, 'type', 'challengeId', 'signature') && matches(command.challengeId, uuid)
        && matches(command.signature, /^0x[a-f0-9]{130}$/i);
    default: return false;
  }
}

export function parseMarket(value: unknown): { mode: MarketMode; command: MarketCommand } | null {
  if (!record(value) || !keys(value, 'mode', 'command') || (value.mode !== 'fixture' && value.mode !== 'testnet')
    || !record(value.command) || !valid(value.command)) return null;
  return value as { mode: MarketMode; command: MarketCommand };
}
