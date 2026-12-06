import type { PlazaArt } from '../integration-lab/labRender';
import { backdropRoofs, townArchitecture } from './marketArchitecture';
import { marketStalls, mintWeatherVane, supplyCrates } from './marketStalls';
import { pennantCords, skyline, streetDetails, streetFloor, streetMotion, streetSurface } from './marketStreetArt';
import { allMarketPlaces } from './marketWorld';
import { guildApproachArchitecture, guildApproachLand } from './guild/guildApproachArt';
import { guildArchitecture, guildLand, guildPennants } from './guild/guildArt';
import { guildCourtDoor, guildCrossing, guildEntrance, guildFrieze, guildHall, guildWaypost } from './guild/guildLayout';
import { guildWorkArt } from './guild/guildWorkArt';

export const marketArt: PlazaArt = {
  stations: allMarketPlaces,
  landmarks: [
    { x: guildEntrance.x, z: guildEntrance.z + .84, height: 5.72, service: 'Traders Guild' },
    { x: guildWaypost.x, z: guildWaypost.z + .22, height: 3.11, service: 'Guild Walk →' },
    { x: guildCourtDoor.x, z: guildCourtDoor.z + .30, height: 4.18, service: 'Guild Court' },
  ],
  backdrop: 0xd1aa8f,
  floor: streetFloor,
  scenery: [],
  cargo: supplyCrates,
  dialogueSpace: true,
  guildWorkArea: guildHall,
  wallArt: { ...guildFrieze, image: new URL('../../assets/market/guild/woven-crest.webp', import.meta.url).href },
  neighborhood: {
    land: [...streetSurface, ...guildApproachLand, ...guildLand],
    structures: [...skyline, ...backdropRoofs, ...townArchitecture, ...pennantCords, ...streetDetails,
      ...marketStalls, ...guildApproachArchitecture, ...guildArchitecture],
    motion: (seconds) => [...streetMotion(seconds), ...mintWeatherVane(seconds), ...guildPennants(seconds)],
    work: guildWorkArt,
    citizens: [
      { route: [[10.75, 5.9, 2], [6.75, 5.45], [3.7, 4.55], [2.4, 1.15, 1.3], [5.4, 1.15], [9.9, 3.30]],
        start: 5.7, speed: 2.2, scale: .66, tint: 0xcce7a1, palette: 'sage', carry: true },
      { route: [[-6.0, .28], [-10.8, 1.45, 2.7], [-10.87, 6.8], [-6.3, 8.0, 3.05], [-5.82, 4.9]],
        start: 1.1, speed: 1.8, scale: .72, tint: 0xf9bd9c, palette: 'ochre' },
      { route: [[-.8, 12.83], [1.3, 9.46], [1.34, 3.3], [1.36, -3.9, 3.2], [-.94, -.81]],
        start: 5.5, speed: 2.15, scale: .62, tint: 0xd1d4f9, palette: 'indigo' },
      { route: [[8.65, -4.25], [10.5, -1.53], [9.94, .95, 4], [7.91, 1.9], [5.03, .17], [3.72, -4.44, 2.04]],
        start: 8.5, speed: 1.96, scale: .69, tint: 0xeeb6db, palette: 'original' },
      { route: [[12.55, -16.54, 1.4], [12.6, -10.65], [18.75, -10.66], [21.2, -12.45],
        [26.24, -12.89, 2.2], [18.75, -12.76], [18.75, -10.65], [12.8, -10.62]],
        start: 2, speed: 2.08, scale: .66, tint: 0xe5cfaa, palette: 'ochre', carry: true },
      { route: [[3.5, -5.07, .9], [8.75, -5.1], [guildCrossing.x + .55, guildCrossing.z],
        [guildEntrance.x + .48, -12.91, 1.75], [guildEntrance.x - .47, -12.83], [12.05, -6.52], [7.4, -6.31]],
        start: 4.6, speed: 1.88, scale: .66, tint: 0xe1c2bf, palette: 'indigo' },
    ],
  },
};
