import { guildDesks, guildEntrance, type MarketWaypoint } from './guild/guildLayout';
import { marketStationIcon, type HudIcon } from './marketHudIcons';
import { marketPlaces, districtPlaces, type MarketPlace } from './marketWorld';
import { meetingTables, waterCourt } from './marketLayout';

export type MapDestination = MarketWaypoint & { icon: HudIcon };
export const guildMapDestination = { ...guildEntrance, label: 'Traders Guild', icon: 'guild' } satisfies MapDestination;
export const guildDirections = 'Main doors off the bank forecourt';

function destination({ id, service, x, z }: MarketPlace): MapDestination {
  return { x, z, label: service, icon: marketStationIcon(id) };
}

export const marketDestinations = [...marketPlaces, ...districtPlaces].map(destination);
// Set the waypoint on the open side so the player never heads through a table or a stool.
export const gatheringDestinations: MapDestination[] = [
  { x: waterCourt.x, z: waterCourt.z + 1.92, label: 'Fountain steps', icon: 'gather' },
  ...meetingTables.map(({ x, z, name }) => ({ x, z: z + 1.39, label: name, icon: 'gather' as const })),
];
export const guildDestinations = [
  ...guildDesks.map((desk) => destination({ ...desk, ...desk.publicPoint })),
];
