import type { PlazaArt } from '../integration-lab/labRender';
import { backdropRoofs, townArchitecture } from './marketArchitecture';
import { marketStalls, mintWeatherVane, supplyCrates } from './marketStalls';
import { pennantCords, skyline, streetDetails, streetFloor, streetMotion, streetSurface } from './marketStreetArt';
import { allMarketPlaces, type MarketPlace } from './marketWorld';
import { districtLandmarks } from './marketDistricts';
import { districtGround, districtStructures } from './marketDistrictArt';
import { marketMosaic } from './marketMosaic';
import { commonsTables, commonsWeave } from './marketCommons';
import { marketParapets } from './marketParapets';
import { guildApproachArchitecture, guildApproachLand } from './guild/guildApproachArt';
import { guildArchitecture, guildLand, guildPennants } from './guild/guildArt';
import { guildCourtDoor, guildEntrance, guildFrieze, guildHall, guildWaypost } from './guild/guildLayout';
import { guildStall } from './guild/guildStallArt';
import { guildWorkArt } from './guild/guildWorkArt';
import { deliverGoods, dispatchPorter } from './marketCargoArt';
import { cargos, createMarketCrowd } from './marketCrowd';
import { promenades } from './marketPromenades';

const baseArt = {
  stations: allMarketPlaces,
  landmarks: [
    ...districtLandmarks,
    { x: guildEntrance.x, z: guildEntrance.z + .79, height: 7.29, service: 'Traders Guild' },
    { x: guildWaypost.x, z: guildWaypost.z + .22, height: 3.11, service: 'Guild Walk →' },
    { x: guildCourtDoor.x, z: guildCourtDoor.z + .30, height: 5.54, service: 'Guild Court' },
  ],
  backdrop: 0xeeb999,
  horizon: new URL('../../assets/market/windscar-vista.webp', import.meta.url).href,
  floor: streetFloor,
  scenery: [],
  cargo: supplyCrates,
  dialogueSpace: true,
  guildWorkArea: guildHall,
  wallArt: { ...guildFrieze, image: new URL('../../assets/market/guild/woven-crest.webp', import.meta.url).href },
  neighborhood: {
    land: [...districtGround, ...streetSurface, ...guildApproachLand, ...guildLand, ...marketMosaic, ...commonsWeave],
    structures: [...districtStructures, ...marketParapets, ...skyline, ...backdropRoofs, ...townArchitecture, ...pennantCords, ...streetDetails,
      ...commonsTables, ...marketStalls, ...guildApproachArchitecture, ...guildArchitecture],
    motion: (seconds) => [...streetMotion(seconds), ...mintWeatherVane(seconds), ...guildPennants(seconds)],
    work: guildWorkArt,
    citizens: [],
  },
} satisfies PlazaArt;

export function projectMarketArt(stations: readonly MarketPlace[], crowd = createMarketCrowd()): PlazaArt {
  const citizens = promenades.map(({ carry }, i) => ({
    read: () => crowd.residents[i], carry,
    speaking() {
      if (crowd.social.listeners.includes(i)) return {};
      return crowd.social.voices.find(v => v.actor === i);
    },
  }));
  return { ...baseArt, stations, neighborhood: { ...baseArt.neighborhood,
    citizens: [...citizens, ...cargos.map(item => dispatchPorter(crowd, item))],
    overhear: () => crowd.line,
    work: (state, frame) => {
      const parts = [...guildWorkArt(state, frame)];
      if (!frame.reducedMotion && !state.open) for (const deal of crowd.social.deals) deliverGoods(parts, deal);
      return parts;
    },
    structures: [...baseArt.neighborhood.structures, ...stations.flatMap((s) => s.kind === 'guild' && s.pitch ? [guildStall(s)] : [])] } };
}
export const marketArt = projectMarketArt(allMarketPlaces);
