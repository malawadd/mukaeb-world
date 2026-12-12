import type { GuildItem } from '../../market/guildProtocol';
import type { ExpediteShipment, WorldRoute } from '../../market/worldEconomy';
import type { RoamSnapshot } from '../sim/types';
import { districtDesign, districtDesigns } from './designs';
import type { DistrictId } from './model';
import { districtStation, stationPosition } from './simulation';

const stations: Record<DistrictId, string[]> = {
  court: ['court-board', 'court-freight-receiving'],
  east: ['east-order', 'east-dispatch-office'],
  flats: ['glass-order', 'glass-dock'],
  spring: ['produce-rack'],
  canyon: ['water-counter'],
  northwatch: ['refuge'],
  ridge: ['forecast'],
};

export const dispatchSites = Object.entries(stations).flatMap(([id, names]) => {
  const district = id as DistrictId;
  return names.map((name) => {
    const station = districtStation(districtDesign(district), name);
    return { district, name: station.label, ...stationPosition(station) };
  });
});

// Focus tracks the last quest interaction, which may be miles behind a traveler.
export function currentDistrict({ district, zone, player }: RoamSnapshot) {
  if (zone === 'cistern') return 'canyon';
  const id = district?.scenario.id;
  if (id && id !== 'joined') return id;
  return districtDesigns.find(({ bounds }) => player.x >= bounds.west && player.x <= bounds.east
    && player.z >= bounds.north && player.z <= bounds.south)?.id;
}

export function localRoute(routes: WorldRoute[], district?: DistrictId, selected?: GuildItem) {
  const match = routes.find(r => r.item === selected);
  if (match) return match;
  const local = district === 'canyon' ? routes.filter(r => r.item === 'storm-filter')
    : district === 'east' ? routes.filter(r => r.item !== 'copper-ore')
    : routes.filter(r => r.district === district);
  const candidates = local.length ? local : routes;
  return candidates.find(r => r.shipment && !r.shipment.expedited) ?? candidates.find(r => r.shipment) ?? candidates[0];
}

export function dispatchAccess(snapshot: RoamSnapshot, route: WorldRoute, now: number): {
  instruction: string; command?: ExpediteShipment;
} {
  const shipment = route.shipment;
  if (!shipment) return { instruction: 'Waiting for the next consignment.' };
  if (shipment.arrivesAt <= now) return { instruction: 'Checking the delivery stamp…' };
  if (shipment.expedited) return { instruction: 'Priority seal applied. The courier has the fast lane.' };
  const district = currentDistrict(snapshot);
  if (district !== route.district && (district !== 'east' || route.item === 'copper-ore')) {
    return { instruction: route.item === 'copper-ore' ? 'Halim stamps priority cargo at Northwatch.'
      : 'Send by fast lane from the source or East Waystation.' };
  }
  const { player, zone, dialogue } = snapshot;
  const nearby = dispatchSites.filter(s => s.district === district).map(site => ({
    site, distance: Math.hypot(player.x - site.x, player.z - site.z),
  })).sort((a, b) => a.distance - b.distance)[0];
  if (zone !== 'basin' || nearby.distance > 9 || Math.abs(nearby.site.y - player.y) > 2.5) {
    const angle = Math.atan2(nearby.site.x - player.x, player.z - nearby.site.z);
    const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return { instruction: `Reach ${nearby.site.name} · ${Math.ceil(nearby.distance)} m ${compass[(Math.round(angle * 4 / Math.PI) + 8) % 8]}` };
  }
  if (player.ride !== 'foot') return { instruction: 'Dismount to stamp a priority seal.' };
  if (dialogue || snapshot.district?.opened || snapshot.district?.discovery) {
    return { instruction: 'Finish your conversation to stamp a priority seal.' };
  }
  return { instruction: nearby.site.name,
    command: { type: 'expedite-shipment', item: route.item, shipmentId: shipment.id, district } };
}
