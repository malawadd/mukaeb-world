import { groundHeight } from './terrain';
import type { Monument } from './types';

const x = -128, z = 112.1, y = groundHeight(x, z);
const column = (side: number): Monument => ({ id: `spring-entry-pier-${side}`, kind: 'wall', x: x + side * 2.68,
  y: y - .14, z, w: 1.05, h: 4.8, d: .58, color: 0xc69670 });

export const springEntryPiers = [-1, 1].map(column);
export const springEntryLintel: Monument = { id: 'spring-entry-lintel', kind: 'wall', x, y: y + 4.41, z,
  w: 6.47, h: .73, d: .70, color: 0xc49067 };
export const springEntrySolids = [...springEntryPiers, springEntryLintel];

export const springRoadFlume = { from: -114.6, to: -104.26, z: 87.95, channelTop: 5.36 };
const { from, to, channelTop } = springRoadFlume;
const supports: Monument[] = [from - .12, to + .06].map((at, index) => {
  const floor = groundHeight(at, springRoadFlume.z) - .12;
  return { id: `spring-road-flume-pier-${index}`, kind: 'wall', x: at, y: floor, z: springRoadFlume.z,
    w: .67, d: 1.73, h: Math.max(.5, channelTop - .52 - floor), color: 0xb78561 };
});
export const springFlumeSolids: readonly Monument[] = [...supports, {
  id: 'spring-road-flume-deck', kind: 'wall', x: (from + to) * .5, y: channelTop - .72, z: springRoadFlume.z,
  w: to - from, h: 1.07, d: 1.48, color: 0xc89972,
}];
