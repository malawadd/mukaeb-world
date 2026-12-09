import { marketArt } from '../market/marketArt';
import { marketLandmarks } from '../market/marketLayout';
import { createMarketWorld, marketPlaces, stepMarketWithTargets, type MarketWorld } from '../market/marketWorld';
import type { WorldInput } from '../playground/world';

const introductions = [
  { id: 'stall',
    introduction: 'Welcome to Caravan Exchange! This is the first stop for a long day on the road. We keep bread, water, lamp oil, and a little room in the shade for anyone who needs it.',
    greeting: 'Good to see you again! Come sit in the shade a while. There’s always water at the stall.' },
  { id: 'glasswind',
    introduction: 'See that woven filter? It keeps salt dust out of your scarf when the wind picks up. Past the flats, watch the trail flags. When they snap sideways, wait for the gust to pass.',
    greeting: 'The wind is turning over the flats. If the trail flags start snapping, find a little shelter and let it pass.' },
  { id: 'windscar',
    introduction: 'We pack rope, spare lanterns, and water for the ridge. When you’re ready, the south gate opens onto Caravan Court. Follow the wagon road or see where the trails take you. We’ll be here when you come back.',
    greeting: 'Back from the basin? I hope you found something worth telling us about. The road through the south gate will be here when you’re ready.' },
] as const;

export const marketTourStops = introductions.map((entry) => {
  const place = marketPlaces.find(({ id }) => id === entry.id)!;
  return { ...entry, place, x: place.x, z: place.z, label: place.service };
});

export const marketBasinGate = {
  id: 'basin-gate', x: marketLandmarks.gate.x, z: 12.5, label: 'Return to Windscar Basin',
} as const;

export type StoryMarketMode = 'tour' | 'revisit';
type StoryMarketStation = typeof marketTourStops[number]['id'] | typeof marketBasinGate.id;
type StoryMarketWorld = MarketWorld<StoryMarketStation>;

const tourTargets = marketTourStops.map((stop) => [stop]);
const revisitTargets = [...marketTourStops, marketBasinGate];
const revisitArt = {
  ...marketArt,
  landmarks: [...(marketArt.landmarks ?? []), {
    ...marketLandmarks.gate, z: marketLandmarks.gate.z - .7, height: 5.24, approachZ: 6.5, service: 'Windscar Basin',
  }],
};

export function stepStoryMarket(world: StoryMarketWorld, input: WorldInput, dt: number, mode: StoryMarketMode, stopIndex: number) {
  const targets = mode === 'tour' ? tourTargets[stopIndex] : revisitTargets;
  return stepMarketWithTargets(world, input, dt, targets);
}

export function storyMarketModel(mode: StoryMarketMode, tourIndex: () => number) {
  return {
    create: createMarketWorld<StoryMarketStation>,
    step: (world: StoryMarketWorld, input: WorldInput, dt: number) => stepStoryMarket(world, input, dt, mode, tourIndex()),
    art: mode === 'tour' ? marketArt : revisitArt,
    attributes: 'market',
  } as const;
}
