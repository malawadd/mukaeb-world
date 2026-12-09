import type { Point } from '../free-roam/sim/types';

export type Crop = 'garden' | 'orchard';
export type VillageStop = 'weaver' | 'guest' | 'market';
export type VillageChoice = 'take-mat' | 'hang-mat' | 'sell-mat' | 'sell-crop';
export type VillageState = {
  mat: 'loom' | 'carried' | 'hung' | 'sold';
  crop: { kind: Crop; count: number } | null;
  dispatched: number | null;
  produceSold: boolean;
  marks: number;
  jobDelay: Record<VillageStop, number>;
};
type Choice = { id: VillageChoice; label: string };

export const villageStations: Record<VillageStop, Point & { label: string; person: string }> = {
  weaver: { x: -23.4, z: 42.8, label: 'Talk to Sabiha', person: 'Sabiha · Reed weaver' },
  guest: { x: -21.4, z: 37.25, label: 'Talk to Tariq', person: 'Tariq · Caravan guest' },
  market: { x: 19.45, z: 39.6, label: 'Talk to Nadir', person: 'Nadir · Freight broker' },
};

export const newVillage = (): VillageState => ({ mat: 'loom', crop: null, dispatched: null, produceSold: false, marks: 0,
  jobDelay: { weaver: 0, guest: 0, market: 0 } });

const shiftRoutes: Record<VillageStop, readonly [Point, Point, Point]> = {
  weaver: [{ x: -23.9, z: 42.73 }, { x: -23.4, z: 43.9 }, { x: -22.85, z: 44.5 }],
  guest: [{ x: -21.6, z: 37.05 }, { x: -23.08, z: 36.1 }, { x: -24.5, z: 36.2 }],
  market: [{ x: 20.2, z: 39.15 }, { x: 19.85, z: 36.1 }, { x: 18.4, z: 35.5 }],
};

export function villageShift(state: VillageState, place: VillageStop, tick: number, dry: boolean) {
  const route = shiftRoutes[place];
  const phase = ((tick - state.jobDelay[place]) / 60 + (dry ? 0 : 9)) % 24 / 8;
  const station = Math.floor(phase), from = route[station], to = route[(station + 1) % route.length];
  const progress = Math.max(0, (phase % 1 - .59) / .41);
  return { x: from.x + (to.x - from.x) * progress, z: from.z + (to.z - from.z) * progress,
    yaw: Math.atan2(to.x - from.x, to.z - from.z), walking: progress > 0, station };
}

const freightLane = [
  { x: 17.0, z: 15.65 }, { x: 15.75, z: 18.6 }, { x: 15.8, z: 23.45 },
  { x: 13.95, z: 28.0 }, { x: 13.95, z: 36.15 }, { x: 18.5, z: 37.16 },
];
const legs = freightLane.slice(1).map((to, i) => {
  const from = freightLane[i], x = to.x - from.x, z = to.z - from.z;
  return { from, x, z, length: Math.hypot(x, z), yaw: Math.atan2(x, z) };
});
const freightSpeed = 2.65 / 60;
const freightLength = legs.reduce((total, leg) => total + leg.length, 0);

export function freightArrived(state: VillageState, tick: number) {
  return state.dispatched !== null && (tick - state.dispatched) * freightSpeed >= freightLength;
}

export function freightPose(state: VillageState, tick: number) {
  if (state.dispatched === null) return null;
  let traveled = (tick - state.dispatched) * freightSpeed;
  for (const leg of legs) {
    if (traveled <= leg.length) {
      const t = Math.max(0, traveled / leg.length);
      return { x: leg.from.x + leg.x * t, z: leg.from.z + leg.z * t, yaw: leg.yaw };
    }
    traveled -= leg.length;
  }
  return null;
}

export function cropPrice(kind: Crop, dry: boolean) {
  return kind === 'garden' ? (dry ? 2 : 1) : (dry ? 2 : 3);
}

export function villageConversation(state: VillageState, place: VillageStop, dry: boolean, tick: number) {
  const title = villageStations[place].person;
  const choices: Choice[] = [];
  if (place === 'weaver') {
    if (state.mat === 'loom') choices.push({ id: 'take-mat', label: 'Take the reed screen' });
    const detail = {
      loom: 'I split reeds here in the shade and weave with water from the court. This screen is ready. Tariq needs it in the north room, or Nadir can pay for it at the market.',
      carried: 'Tariq is through the open door on the north side of the court. Nadir buys crafted goods across the caravan road.',
      hung: 'Tariq can rest in that room now. When his caravan leaves, he will take our next load.',
      sold: 'Nadir has our screen. I’ll wet the next reeds for the guest room after this shift.',
    }[state.mat];
    return { title, detail, choices };
  }
  if (place === 'guest') {
    if (state.mat === 'carried') choices.push({ id: 'hang-mat', label: 'Hang the screen for Tariq' });
    const detail = state.mat === 'hung' ? 'The screen takes the glare off the bedding. Your next produce sale gets a one-mark bonus. I’ve arranged space on my wagon.'
      : 'I’m resting the team while the growers fill my wagon. A reed screen from Sabiha would shade this room.';
    return { title, detail, choices };
  }
  if (state.mat === 'carried') choices.push({ id: 'sell-mat', label: 'Sell reed screen · 3 marks' });
  const delivered = freightArrived(state, tick);
  if (state.crop && delivered && !state.produceSold) {
    const price = state.crop.count * cropPrice(state.crop.kind, dry) + Number(state.mat === 'hung');
    choices.push({ id: 'sell-crop', label: `Sell packed harvest · ${price} marks` });
  }
  const demand = dry ? 'Dry shift orders pay two marks per bundle of herbs or basket of fruit.'
    : 'A full head pool brings our fruit order. Fruit pays three marks a basket. Herbs pay one a bundle.';
  const cargo = state.produceSold ? 'Your lot is on the shipping rack.' : delivered ? 'The growers have delivered your lot.'
    : state.crop ? 'Dima is walking your lot down the freight lane. Wait for the crates at my counter.'
      : 'The packing hall sends your lot here once the growers seal it.';
  return { title, detail: `${demand} ${cargo} Your purse holds ${state.marks} marks.`, choices };
}

export function villageTrade(state: VillageState, place: VillageStop, choice: VillageChoice, dry: boolean, tick: number) {
  if (!villageConversation(state, place, dry, tick).choices.some(({ id }) => id === choice)) return null;
  switch (choice) {
    case 'take-mat': return { state: { ...state, mat: 'carried' as const }, notice: 'Screen in hand. Help Tariq in the north room or cross the road to sell it.' };
    case 'hang-mat': return { state: { ...state, mat: 'hung' as const }, notice: 'The guest room is shaded. Tariq has offered space for the growers’ cargo.' };
    case 'sell-mat': return { state: { ...state, mat: 'sold' as const, marks: state.marks + 3 }, notice: 'Nadir adds the reed screen to the outbound rack and pays three marks.' };
    case 'sell-crop': {
      if (!state.crop) return null;
      const price = state.crop.count * cropPrice(state.crop.kind, dry) + Number(state.mat === 'hung');
      return { state: { ...state, produceSold: true, marks: state.marks + price }, notice: `Nadir loads the produce and pays ${price} marks.` };
    }
  }
}
