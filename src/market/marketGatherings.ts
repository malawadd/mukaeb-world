import type { GroundPoint } from '../playground/world';
import { guildCatalog, type GuildFill, type GuildSnapshot } from './guildProtocol';
import { commons } from './marketPromenades';
import { gap, type Walker } from './marketSteering';

export type StreetBook = Pick<GuildSnapshot, 'asOf' | 'fills' | 'orders' | 'world' | 'shops'>;
export type StreetLine = { speaker: string; text: string };
type Exchange = { lines: StreetLine[]; fill?: GuildFill };
type Gathering = { wait: number; visit: number; conversation?: Exchange; elapsed: number };
type Voice = StreetLine & GroundPoint & { age: number; actor: number };
export type Handoff = { seller: GroundPoint; buyer: GroundPoint; fill: GuildFill; progress: number };
export type SocialFrame = { voices: Voice[]; listeners: number[]; deals: Handoff[]; departures: number[] };
const names = [['Suri', 'Mika'], ['Basim', 'Ira'], ['Mali', 'Rafi']];
const idleTalk = [
  ['Tea while the sand settles?', 'Just one cup. I’m on the next run.'],
  ['Did you hear the pass is open?', 'I’ll ask at the freight rack.'],
  ['Try one of these dates.', 'Save a few for the night crew.'],
  ['Where do I weigh the ore?', 'Take the east road to Tamar.'],
  ['My filter’s full of dust.', 'See the outfitter by the fountain.'],
  ['Another trip to the flats?', 'As soon as my boots dry.'],
];
const team = (name: string | undefined, fallback: string) => name && name.length <= 25 ? name : fallback;

function deal(fill: GuildFill, speakers: string[], cycle: number): Exchange {
  const { item, coin, price, quantity, buyerName, sellerName } = fill;
  const plural = quantity === 1 ? '' : 's';
  const lot = quantity + ' ' + {
    'copper-ore': 'sack' + plural + ' of ore', 'rough-hide': 'hide' + plural,
    'glass-sand': 'sack' + plural + ' of sand', 'salt-crate': 'salt crate' + plural,
    'storm-filter': 'filter' + plural,
  }[item];
  const amount = quantity * price + ' ' + coin;
  const lines = [
    [lot + ' ready to go.', amount + ' paid. Send it through!'],
    [lot + ', as ordered.', 'Here’s your ' + amount + '.'],
    ['That’s ' + price + ' ' + coin + ' each.', 'Deal. I’ll take ' + lot + '.'],
  ][cycle % 3];
  return { fill, lines: [
    { speaker: team(sellerName, speakers[0]), text: lines[0] },
    { speaker: team(buyerName, speakers[1]), text: lines[1] },
  ] };
}

export function exchangeAt(index: number, visit: number, book: StreetBook | undefined, seen: Set<string>): Exchange {
  const speakers = names[index];
  const dialogue = (pair: string[]): Exchange => ({ lines: pair.map((text, i) => ({ text, speaker: speakers[i] })) });
  const now = book?.asOf ?? 0;
  // The two runners act out a *settled* Practice handoff. Private wallet trades never
  // get attributed to a wandering character, and no animations create new orders.
  if (commons[index].table && book?.world) {
    const fill = book.fills.find(f => f.source === 'world' && now - f.at < 45_000 && now >= f.at && !seen.has(f.id)
      && !book.shops.some(s => s.pitch && [f.sellerShopId, f.buyerShopId].includes(s.id)));
    if (fill) {
      seen.add(fill.id);
      if (seen.size > 32) seen.delete(seen.values().next().value!);
      return deal({ ...fill }, speakers, visit + index);
    }
  }
  if (book && visit % 3 !== 2) {
    const bids = book.orders.filter(o => o.side === 'bid' && o.available && (!o.expiresAt || o.expiresAt > now));
    const bid = bids[(visit + index) % bids.length];
    const buyer = bid && book.shops.find(s => s.id === bid.shopId);
    if (buyer) return dialogue(['Who needs ' + guildCatalog[bid.item].name.toLowerCase() + '?',
      buyer.name + ' offers ' + bid.price + ' ' + bid.coin + ' each.']);
  }
  if (book?.world?.weather === 'Ridge dust storm') return dialogue(['Where’s the next load?', 'Dust on the ridge. Give it time.']);
  return dialogue(idleTalk[(visit + index) % idleTalk.length]);
}

export function createGatherings() {
  const seen = new Set<string>();
  const groups: Gathering[] = commons.map((_, i) => ({ wait: [.8, 4.4, 6.9][i], visit: 0, elapsed: 0 }));
  function step(actors: Walker[], seated: boolean[], dt: number, book?: StreetBook) {
    const frame: SocialFrame = { voices: [], listeners: [], deals: [], departures: [] };
    groups.forEach((group, i) => {
      const first = i * 2, second = first + 1;
      if (!seated[first] || !seated[second]) return;
      if (!group.conversation) {
        group.wait -= dt;
        if (group.wait > 0) return;
        group.conversation = exchangeAt(i, group.visit++, book, seen);
      }
      const { lines, fill } = group.conversation;
      const time = group.elapsed += dt;
      const turn = time < 3.13 ? 0 : 1;
      const actor = first + turn;
      const age = time - turn * 3.13;
      const { x, z } = actors[actor];
      if (age < 2.95) frame.voices.push({ ...lines[turn], x, z, age, actor });
      frame.listeners.push(turn ? first : second);
      if (fill && time >= 1.56 && time <= 6.52) frame.deals.push({
        seller: actors[first], buyer: actors[second], fill, progress: (time - 1.56) / 4.96,
      });
      if (time > 7.2) {
        frame.departures.push(first, second);
        group.elapsed = 0;
        group.wait = 1.12;
        group.conversation = undefined;
      }
    });
    return frame;
  }
  return { step };
}

export function overhear(voices: SocialFrame['voices'], player: GroundPoint, previous?: Voice) {
  const speaking = voices.find(voice => voice.actor === previous?.actor && gap(voice, player) < 10.5);
  return speaking ?? voices.filter(v => gap(v, player) < 9.5).sort((a, b) => gap(a, player) - gap(b, player))[0];
}
