import type { DistrictId } from '../free-roam/districts/model';
import type { GuildItem } from './guildProtocol';
import type { MarketCoin } from './protocol';

export type WorldShipment = {
  id: string;
  quantity: number;
  departedAt: number;
  arrivesAt: number;
  expedited: boolean;
};

export type WorldRoute = {
  item: GuildItem;
  shopId: string;
  district: DistrictId;
  source: string;
  via: string;
  destination: string;
  production: string;
  use: string;
  coin: MarketCoin;
  stock: number;
  ready: number;
  demand: number;
  price: number;
  previousPrice: number;
  reason: string;
  shipment?: WorldShipment;
  delivered: number;
  consumed: number;
};

export type WorldEvent = {
  id: string;
  at: number;
  item: GuildItem;
  kind: 'produced' | 'dispatched' | 'arrived' | 'consumed' | 'expedited' | 'crafted';
  text: string;
  quantity: number;
};

export type WorldEconomySnapshot = {
  now: number;
  nextTickAt: number;
  weather: string;
  routes: WorldRoute[];
  events: WorldEvent[];
};

export type ExpediteShipment = {
  type: 'expedite-shipment';
  item: GuildItem;
  shipmentId: string;
  district: DistrictId;
};
