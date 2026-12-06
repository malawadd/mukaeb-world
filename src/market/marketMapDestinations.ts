import { guildDesks, guildEntrance, guildPitches, type MarketWaypoint } from './guild/guildLayout';
import { marketStationIcon, type HudIcon } from './marketHudIcons';
import { marketPlaces, type MarketPlace } from './marketWorld';

export type MapDestination = MarketWaypoint & { icon: HudIcon };
export const guildMapDestination = { ...guildEntrance, label: 'Traders Guild', icon: 'guild' } satisfies MapDestination;
export const guildDirections = 'Main doors off the bank forecourt';

function destination({ id, service, x, z }: MarketPlace): MapDestination {
  return { x, z, label: service, icon: marketStationIcon(id) };
}

export const marketDestinations = marketPlaces.map(destination);
export const guildDestinations = [
  ...guildDesks.map((desk) => destination({ ...desk, ...desk.publicPoint })),
  ...guildPitches.map(destination),
];
