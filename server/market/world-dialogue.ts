import type { GuildItem } from '../../src/market/guildProtocol';
import type { WorldEconomySnapshot } from '../../src/market/worldEconomy';
import { itemName } from './world-routes';

const names: Record<GuildItem, RegExp> = {
  'copper-ore': /\b(copper|ore)\b/i, 'rough-hide': /\b(hides?|leather)\b/i,
  'glass-sand': /\b(sand|quartz)\b/i, 'storm-filter': /\bfilters?\b/i, 'salt-crate': /\bsalt\b/i,
};

// Market facts come directly from the same dispatch records as the road and the Guild board.
export function freightReply(world: WorldEconomySnapshot | undefined, station: string, text: string) {
  if (!world) return;
  const route = world.routes.find(r => names[r.item].test(text)) ?? world.routes.find(r => r.shopId === station);
  if (!route) return;
  const { shipment, source, via, destination, stock, price, coin, reason, item } = route;
  if (/\b(why|what changed|driving|happened)\b/i.test(text)
    && /\b(prices?|costs?|cheap\w*|expensive|up|down|changed|high|low|rise|fall|jump\w*)\b/i.test(text)) {
    return reason + '. The ' + itemName(item) + ' counter asks ' + price + ' ' + coin + ' each, with ' + stock + ' left.';
  }
  if (/\b(who (?:is )?(?:buys?|buying|uses?|needs?|wants?)|what (?:do you|are .+) (?:use|for)|where (?:do|does) .+ go)\b/i.test(text)) {
    return route.use;
  }
  if (/\b(when|next|due|eta|how (?:long|soon)|where(?:'s| is) (?:the |my )?(?:shipment|caravan|delivery))\b/i.test(text)
    && /\b(arriv\w*|restock\w*|coming|shipment|caravan|delivery|freight|eta|load|batch|due)\b/i.test(text)) {
    if (!shipment) return source + ' has ' + route.ready + ' ready. No load is on the road just now.';
    const seconds = Math.ceil((shipment.arrivesAt - world.now) / 1000);
    const eta = seconds > 0 ? 'About ' + seconds + ' seconds to ' + destination + '.' : 'Waiting to unload at ' + destination + '.';
    return shipment.quantity + ' × ' + itemName(item) + ' from ' + source + ' via ' + via + '. ' + eta;
  }
  if (/\b(origin|source|sourced|from where|where .*(?:from|made|mined|grown|produced)|how .*(?:made|make|produce|craft|transport))\b/i.test(text)) {
    return route.production + ' The route runs from ' + source + ' through ' + via + ' to ' + destination + '.';
  }
}
