import { guildCatalog, type GuildOrder } from '../../src/market/guildProtocol';
import { marketSpecialists, type SpecialistId } from '../../src/market/marketSpecialists';
import type { MarketDialogueTurn, MarketSnapshot } from '../../src/market/protocol';

const voices = {
  'glass-cutter': {
    role: 'Safa, a glass cutter who works beside the furnace. She cares about the cleanliness of her sand.',
    greeting: 'Hold a pinch up to the light. See those dark grains? I pick them out before the sand goes into the furnace.',
    shelf: 'At my sand bench', demand: 'For the next furnace batch',
  },
  'copper-factor': {
    role: 'Tamar, the copper factor. He weighs ore lots and keeps a careful tally at his weighhouse.',
    greeting: 'Set your sack beside the scales. I weigh the empty sack first so everyone gets a fair measure of ore.',
    shelf: 'On my scales', demand: 'For my weighing yard',
  },
  'loom-broker': {
    role: 'Rima, a leather broker in Loom Court. She sorts hides for the harness makers.',
    greeting: 'Feel along the edge of that hide. The harness makers always ask me to put the thicker pieces aside.',
    shelf: 'On my hide rack', demand: 'For the harness makers',
  },
};

type Topic = 'ask' | 'bid' | 'prices' | 'identity' | 'other';
function topic(text: string): Topic {
  if (/\b(who are you|your name|which district|where are we|where am i|your shop called)\b/i.test(text)) return 'identity';
  if (/\b(bids?|buy orders?|demand|wanted|deliver(?:y|ies)?|sell you|sell to you|i (?:can )?sell|you (?:buy|pay|need|want)|you(?:’|')?re buying|are you buying|buying price|how many .+need)\b/i.test(text)) return 'bid';
  if (/\b(stock|shelf|rack|for sale|available|left|asks?|selling|you sell|you have|can i buy|buy from|how many)\b/i.test(text)) return 'ask';
  if (/\b(prices?|costs?|rates?|offers?|worth|how much|cheaper|lower|discount|bargain|haggle|charge|currency|deal|buy|sell|trade)\b/i.test(text)) return 'prices';
  return 'other';
}

function quote(orders: GuildOrder[], side: 'ask' | 'bid') {
  const quotes: string[] = [];
  for (const coin of ['GLASS', 'WIND'] as const) {
    const lots = orders.filter((order) => order.side === side && order.coin === coin);
    if (!lots.length) continue;
    const best = lots.reduce((price, lot) => side === 'ask' ? Math.min(price, lot.price) : Math.max(price, lot.price), lots[0].price);
    const quantity = lots.filter((lot) => lot.price === best).reduce((units, lot) => units + lot.available, 0);
    quotes.push(`${quantity} at ${best} ${coin} each`);
  }
  return quotes.join(', ');
}

export function specialistDialogue(state: MarketSnapshot, id: SpecialistId, message: string, history: MarketDialogueTurn[]) {
  const voice = voices[id];
  const { item, agent, role, district, name: counter } = marketSpecialists[id];
  const name = guildCatalog[item].name.toLowerCase();
  const shop = state.guild?.shops.find((entry) => entry.id === id);
  const open = shop?.status === 'active' && !shop.packed && (state.mode === 'fixture' || Boolean(state.guild?.live && shop.vault && shop.signer));
  const orders = open ? (state.guild?.orders ?? []).filter((order) => order.shopId === id && order.item === item && order.available > 0) : [];
  const ask = quote(orders, 'ask');
  const bid = quote(orders, 'bid');
  const available = orders.reduce((sum, order) => sum + (order.side === 'ask' ? order.available : 0), 0);
  const units = available === 1 ? 'unit' : 'units';
  const shelf = ask ? `${voice.shelf}, I have ${available} ${units} of ${name}. My best offer is ${ask}.` : `My ${name} shelf is empty.`;
  const demand = bid ? `${voice.demand}, my best bid for ${name} is ${bid}.` : `I have no funded order for ${name} today.`;
  const closed = state.mode === 'testnet' ? 'My Sepolia counter is waiting for the Guild to open trading.' : 'My counter is closed.';
  let intent = topic(message);
  if (/^(?:why|how much|and (?:the )?(?:price|quantity)|what about (?:it|that))[?!.\s]*$/i.test(message.trim())) {
    const prior = history.filter((turn) => turn.speaker === 'player').map((turn) => topic(turn.text)).reverse().find((intent) => intent !== 'other');
    if (prior) intent = prior;
  }
  const text = intent === 'identity' ? `I’m ${agent}, the ${role.toLowerCase()} at ${counter} in ${district}.`
    : intent === 'other' ? voice.greeting : !open ? closed : intent === 'ask' ? shelf : intent === 'bid' ? demand
    : `For ${name}, ${ask ? `I sell ${ask}` : 'my shelf is empty'}. ${bid ? `I buy ${bid}` : 'I have no funded bid'}.`;
  return { role: voice.role, facts: open ? `${shelf} ${demand}` : closed, text, intent };
}
