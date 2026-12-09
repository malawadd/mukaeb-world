import { TRAFFIC_STATIONS, type TrafficStation } from '../performance/trafficStations';
import { placeBoxes, type CubeArt } from './cubeArt';
import { colors as c, craft, pottery, type PropGroup } from './storybookKit';

function localWorksite(station: TrafficStation): CubeArt[] {
  const freight = station.job === 'freight', market = station.job === 'market', gathering = station.job === 'gathering';
  const width = freight ? 3.65 : 2.38, depth = freight ? 1.27 : .84;
  const high = freight ? .36 : gathering ? .48 : .67;
  const parts = [craft(0, 0, 0, width, high, depth, c.grout, 'stone', 'dressed'),
    craft(0, high - .04, 0, width + .09, .10, depth + .09, c.wood, 'timber'),
    craft(0, high - .18, depth * .52, width * .83, .09, .07, market ? c.glaze : c.pale, market ? 'cloth' : 'stone')];
  if (freight) {
    const hatch = station.id.endsWith('unloading') ? c.glaze : c.ochre;
    parts.push(craft(-width * .49, 0, -.28, .14, 2.25, .14, c.oldTimber, 'timber'),
      craft(-width * .49 + .39, 1.73, -.27, .87, .42, .12, hatch, 'tile', 'dressed'),
      craft(-width * .49 + .39, 1.83, -.19, .51, .093, .046, c.pale, 'tile'));
  }
  for (const side of [-1, 1]) {
    const x = side * width * .28;
    if (market) {
      parts.push(craft(x, high + .07, -.01, .55, .15, .52, side === 1 ? c.terra : c.blueCloth, 'cloth'),
        craft(x + .03, high + .22, -.08, .47, .11, .39, side === 1 ? c.linen : c.glaze, 'cloth'));
    } else if (gathering) {
      parts.push(...pottery(x, high + .07, 0, .72, side === 1 ? c.warmGlaze : c.terra));
    } else {
      const tone = freight ? c.wood : c.oldTimber;
      parts.push(craft(x, high + .07, -.03, .58, freight ? .47 : .20, .54, tone, 'timber'),
        craft(x, high + (freight ? .50 : .24), -.03, .62, .055, .58, c.pale, 'timber'));
    }
  }
  if (station.id === 'court-cloth-pickup' || station.id === 'canyon-gates-handoff') {
    const tint = market ? 0x3f827d : c.ochre;
    parts.push(craft(-1.13, 0, -.34, .14, 2.42, .14, c.oldTimber, 'timber'),
      craft(1.13, 0, -.34, .14, 2.42, .14, c.oldTimber, 'timber'),
      craft(0, 2.31, -.03, 2.82, .08, 1.67, tint, 'cloth'));
    for (const x of [-.87, 0, .87]) parts.push(craft(x, 2.33, -.03, .30, .068, 1.69, c.pale, 'cloth'));
  }
  return parts;
}

export const workstationArt: readonly PropGroup[] = TRAFFIC_STATIONS.map((station) => {
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, station, localWorksite(station));
  return { ...station, id: `traffic-station-${station.id}`, boxes };
});
