import copperOre from '../../../assets/market/copper-ore.webp';
import glassSand from '../../../assets/market/glass-sand.webp';
import roughHide from '../../../assets/market/rough-hide.webp';
import type { GuildItem } from '../guildProtocol';
import { MarketItemArt } from '../marketControls';

const materialArt = { 'copper-ore': copperOre, 'glass-sand': glassSand, 'rough-hide': roughHide };

export function GuildItemArt({ item, className }: { item: GuildItem; className: string }) {
  if (item === 'salt-crate' || item === 'storm-filter') return <MarketItemArt className={className} item={item} />;
  return <img className={className} src={materialArt[item]} alt="" draggable={false} />;
}
