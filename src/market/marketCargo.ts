import type { GroundPoint } from '../playground/world';
import type { GuildItem } from './guildProtocol';
import type { WorldEconomySnapshot } from './worldEconomy';

// The visible street leg of a longer journey. Arrivals end by the receiving counter.
// Finished filters leave through the freight rack for the East Waystation.
type Bend = [x: number, z: number];
export const cargoStreets: Record<GuildItem, Bend[]> = {
  'copper-ore': [[24.7, -21.2], [22.02, -21.2], [22.02, -5.4], [13.5, -5.4], [13.5, -.6],
    [10.6, 1.2], [10.35, 2.85], [11.6, 3.92], [18.5, 3.92],
    [19.2, 5.2], [19.2, 15.2], [20.8, 16.65], [26.3, 16.65], [27.7, 18.8], [31, 18.8]],
  'rough-hide': [[21.3, 3.91], [12, 3.91], [6.4, 4.95], [2.6, 5.65], [.35, 8.45], [.35, 21.9],
    [-1.55, 23.4], [-10.6, 23.4], [-12.4, 25.1], [-12.4, 35], [-11, 36.8], [-7, 36.8]],
  'glass-sand': [[14, -.45], [1.3, -.15], [-9.45, -.15], [-11, 1.5], [-11.4, 3.51], [-19, 3.51],
    [-21.5, 2], [-21.5, -6.6], [-23, -8.3], [-34, -8.3]],
  'salt-crate': [[24, 4.35], [18.4, 3.91], [11.65, 3.91], [8.5, 2.95], [7.8, 1.43]],
  'storm-filter': [[-8.5, -.5], [-2.3, -.5], [.25, 1.2], [2.4, 4.75], [8.9, 5.5], [11.55, 3.91], [19, 3.91], [24, 5.1]],
};

type Travel = { id: string; item: GuildItem; start: number; end: number };
type FreightData = Pick<WorldEconomySnapshot, 'now'> & {
  routes: readonly Pick<WorldEconomySnapshot['routes'][number], 'shipment' | 'item'>[];
};
export type StreetFreight = { offset: number; loads: Travel[] };

export function syncStreetFreight(data: FreightData | undefined, previous?: StreetFreight, clock = performance.now()): StreetFreight {
  const loads: Travel[] = [];
  if (!data) return { offset: 0, loads };
  const { now } = data;
  for (const { item, shipment } of data.routes) {
    if (!shipment || shipment.arrivesAt <= now || shipment.departedAt > now || !shipment.quantity) continue;
    const { id, departedAt, arrivesAt } = shipment;
    const departure = item === 'storm-filter';
    const streetDuration = item === 'salt-crate' ? 11_000 : departure ? 17_000 : 27_000;
    const end = departure ? Math.min(arrivesAt, departedAt + streetDuration) : arrivesAt;
    if (end <= now) continue;
    let start = departure ? departedAt : Math.max(departedAt, end - streetDuration);
    const old = previous?.loads.find((trip) => trip.id === id);
    // A district player can expedite a live shipment. Change pace without jumping to another block.
    if (old && old.end > now) {
      if (old.end === end) start = old.start;
      else if (now > old.start) start = now - (now - old.start) * (end - now) / (old.end - now);
      else start = Math.max(start, now);
    }
    loads.push({ id, item, start, end });
  }
  return { offset: now - clock, loads };
}

function street(points: Bend[]) {
  let length = 0;
  const legs = points.slice(1).map(([x, z], i) => {
    const [fromX, fromZ] = points[i];
    const span = Math.hypot(x - fromX, z - fromZ);
    length += span;
    return { x, z, dx: (x - fromX) / span, dz: (z - fromZ) / span, end: length };
  });
  const at = (distance: number): GroundPoint => {
    const leg = legs.find((part) => part.end >= distance) ?? legs[legs.length - 1];
    return { x: leg.x + leg.dx * (distance - leg.end), z: leg.z + leg.dz * (distance - leg.end) };
  };
  return (progress: number) => {
    const distance = progress * length;
    const a = at(distance - .56), b = at(distance + .56);
    return { ...at(distance), yaw: Math.atan2(b.x - a.x, b.z - a.z), distance };
  };
}

const paths = new Map(Object.entries(cargoStreets).map(([item, points]) => [item, street(points)]));
export function sampleStreetFreight(freight: StreetFreight, clock = performance.now()) {
  const now = freight.offset + clock;
  return freight.loads.flatMap(({ id, item, start, end }) => now < start || now >= end ? []
    : [{ id, item, ...paths.get(item)!((now - start) / (end - start)) }]);
}
