import { counterPrice, marketDefinition, marketDialogueLimits, type MarketCoin, type MarketDialogueTurn, type MarketItem, type MarketSnapshot,
  type MarketStation } from '../../src/market/protocol';

export type MarketDialogueIntent = 'bargain' | 'price' | 'stock' | 'restock' | 'delivery' | 'payment' | 'other';

const intentPatterns: [MarketDialogueIntent, RegExp][] = [
  ['bargain', /\b(?:discounts?|haggle|bargain|negotiate|cheaper|overpriced|too expensive|lowest)\b/],
  ['bargain', /\b(?:lower (?:your |the |that )?(?:price|asking price|cost)|(?:go|any|a bit|a little) lower|for (?:less|free)|too much (?:for|to pay))\b/],
  ['bargain', /\b(?:price|cost) (?:be |go )?(?:any )?lower\b|^\s*lower[?!.,\s]*$/],
  ['bargain', /\b(?:better (?:deal|price|offer)|do better|beat (?:that|the) price|come down|go down|price down|wiggle room|half (?:off|price))\b/],
  ['bargain', /\b(?:best (?:deal|price|offer|you can do)|(?:pay|offer|take|accept|settle for|do|sell (?:it )?for)\s+(?:less|\d+))\b/],
  ['restock', /\b(?:restock|quartermaster|worker|shipment|resupply|replenish|more stock|new stock|more filters|next delivery)\b/],
  ['delivery', /\b(?:deliver|delivery|freight|loading rack|driver|hand (?:it|this) over|turn (?:it|this) in)\b/],
  ['payment', /\b(?:which currency|what currency|can i (?:pay|use)|(?:pay|buy) (?:in|with)|(?:take|accept) (?:wind|glass|marks|seals)|(?:where|how) (?:do i |can i )?exchange)\b/],
  ['price', /\b(?:how much|what do you charge|what are you charging|price|cost|rate|quote|offer|worth|expensive)\b/],
  ['stock', /\b(?:do you (?:have|sell)|are you selling|what (?:are|do) you (?:sell|have|selling)|in stock|out of stock|available|any (?:filters?|crates?|salt)|how many|sold out|shelf|stock|buy)\b/],
];

function dialogueIntent(message: string): MarketDialogueIntent {
  const normalized = message.toLowerCase().replace(/\s+/g, ' ');
  return intentPatterns.find(([, pattern]) => pattern.test(normalized))?.[0] ?? 'other';
}

function priceIn(amount: number, coin: MarketCoin) {
  const currency = marketDefinition.coins[coin].name;
  return `${amount} ${amount === 1 ? currency.slice(0, -1) : currency}`;
}

function namedItem(item: MarketItem) {
  return marketDefinition.goods[item].name.toLowerCase();
}

function stockLine(item: MarketItem, count: number) {
  return `I have ${count} ${namedItem(item)}${count === 1 ? '' : 's'} on the shelf.`;
}

function outfittersLine(state: MarketSnapshot, intent: MarketDialogueIntent) {
  const item = 'storm-filter';
  const count = state.stock[item];
  const { coin } = marketDefinition.goods[item];
  const price = counterPrice(state, item);
  const cost = priceIn(price, coin);
  const restock = 'Ask the quartermaster to restock.';
  const empty = state.operations.some(({ kind, status }) => kind === 'restock' && status === 'confirmed')
    ? 'The last batch is spoken for.'
    : 'The storm emptied my shelf.';
  if (intent === 'bargain') return count
    ? `I keep the price at ${cost} per filter. I can set one aside if you ask for an offer.`
    : `The price stays at ${cost} per filter. ${empty} ${restock}`;
  if (intent === 'price') return count
    ? `A storm filter costs ${cost}. Ask for an offer when you’re ready.`
    : `A storm filter costs ${cost} when it’s in stock. ${restock}`;
  if (intent === 'restock') return count
    ? `The last crate came through. ${stockLine(item, count)}`
    : `${empty} ${restock}`;
  if (intent === 'delivery') return state.delivered
    ? 'The driver already fitted your filter. The caravan can leave.'
    : 'Take a storm filter to the freight keeper at Court Dock.';
  if (intent === 'payment') return 'I take Glasswind Seals for filters. The Town Bank exchanges Windscar Marks for Seals.';
  if (!count) return `${empty} ${restock}`;
  return intent === 'stock' ? stockLine(item, count) : 'Fresh filters came in from the freight rack. What are you looking for?';
}

function provisionerLine(state: MarketSnapshot, intent: MarketDialogueIntent) {
  const item = 'salt-crate';
  const count = state.stock[item];
  const { coin } = marketDefinition.goods[item];
  const price = counterPrice(state, item);
  const cost = priceIn(price, coin);
  if (intent === 'bargain') return `My price is firm at ${cost} per salt crate.${count ? '' : ' I have no crates to offer right now.'}`;
  if (intent === 'price') return `A salt crate costs ${cost}.${count ? '' : ' I’m sold out at the moment.'}`;
  if (intent === 'delivery') return 'The freight keeper at Court Dock handles caravan deliveries. I sell salt for the road.';
  if (intent === 'payment') return 'I take Windscar Marks here. The Town Bank can exchange your Glasswind Seals.';
  if (!count) return 'My salt crates are sold out. Check back later.';
  if (intent === 'stock' || intent === 'restock') return stockLine(item, count);
  return 'The salt carts made it in before the wind. Need supplies for the road?';
}

function clerkLine(state: MarketSnapshot, intent: MarketDialogueIntent) {
  const { stall } = state;
  if (!stall) return intent === 'bargain' ? 'No keeper has listed anything here to bargain over.' : 'The awning is empty. This stall is available to claim.';
  if (!stall.clerk) return stall.mine
    ? 'Assign a clerk before opening the stall to shoppers.'
    : 'The stall hasn’t opened for business. Check back when the keeper assigns a clerk.';
  if (!stall.item || stall.price === null) return stall.mine
    ? 'Set out a good and choose its asking price.'
    : 'There’s nothing on the shelf yet. Check back when the keeper lists something.';
  const item = namedItem(stall.item);
  const cost = priceIn(stall.price, 'GLASS');
  if (intent === 'bargain') return stall.mine
    ? `You set the ${item} at ${cost}. Use Update asking price if you want to lower it.`
    : `The keeper set the ${item} at ${cost}. I can only sell at the listed price.`;
  if (intent === 'payment') return 'Sales at this stall are in Glasswind Seals. The Town Bank can exchange your Marks.';
  if (intent === 'delivery') return 'This is a sales counter. The freight keeper at Court Dock handles deliveries.';
  if (intent === 'restock') return 'The keeper brings the goods for this stall. Check back for another listing.';
  return `There’s a ${item} listed for ${cost}.`;
}

function stationLine(state: MarketSnapshot, station: MarketStation, intent: MarketDialogueIntent) {
  switch (station) {
    case 'glasswind': return outfittersLine(state, intent);
    case 'windscar': return provisionerLine(state, intent);
    case 'stall': return clerkLine(state, intent);
    case 'bank': return intent === 'bargain'
      ? 'The counter uses the current pool rate for everyone. Ask for a fresh quote to see the rate and fee.'
      : 'I exchange Windscar Marks and Glasswind Seals. Ask for today’s rate before signing.';
    case 'rack': return state.delivered ? 'The filter is fitted. The caravan has a clear way out.'
      : state.bag['storm-filter'] ? 'You have the filter we need. Hand it over and I can clear the caravan.'
        : 'The driver needs one storm filter before the caravan can leave.';
    case 'faucet': {
      const { amount, coin } = marketDefinition.credit;
      return `I can pass along ${priceIn(amount, coin)} for the road. Claim the credit at this counter.`;
    }
  }
}

const reasons = /^(?:why|why not|how come)[?!.\s]*$/i;
const followUps = /^(?:and then|what about (?:it|that)|what (?:about )?next|for (?:it|that))[?!.\s]*$/i;

function lastCommerceIntent(history: MarketDialogueTurn[]): MarketDialogueIntent {
  const prior = history.slice(-marketDialogueLimits.history).reverse().find(({ speaker, text }) =>
    speaker === 'player' && !reasons.test(text.trim()) && !followUps.test(text.trim()));
  return prior ? dialogueIntent(prior.text) : 'other';
}

function explainPrice(state: MarketSnapshot, station: MarketStation) {
  switch (station) {
    case 'glasswind': return 'The price on the shelf is what I charge every caravan. I can ask the quartermaster for more filters.';
    case 'windscar': return 'Every caravan pays the same posted price for salt at my counter.';
    case 'stall':
      if (!state.stall?.item || !state.stall.clerk) return;
      return state.stall.mine ? 'You choose the price as keeper. I quote what you list at the counter.'
        : 'The keeper chooses the asking price. My job is to sell at that price.';
    case 'bank': return 'The pool sets the live exchange rate. A new quote shows what you would pay and receive.';
  }
}

export function marketDialogue(state: MarketSnapshot, station: MarketStation, message: string, history: MarketDialogueTurn[] = []) {
  const explicit = dialogueIntent(message);
  const why = reasons.test(message.trim());
  const followUp = why || followUps.test(message.trim());
  const intent = explicit === 'other' && followUp ? lastCommerceIntent(history) : explicit;
  const explanation = why && (intent === 'price' || intent === 'bargain') ? explainPrice(state, station) : undefined;
  return { intent, text: explanation ?? stationLine(state, station, intent) };
}
