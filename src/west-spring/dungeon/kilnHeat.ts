import { bounded, fanNames, kilnDistance, kilnSectors, kilnStations, labelSector, nearestSector, nextBellows,
  type BellowsMode, type KilnActor, type Sector } from './kilnLayout';

export type KilnSeam = { temperature: number; layers: 0 | 1 | 2; phase: 'bare' | 'bonding' | 'warped' | 'sealed'; seatedAt: number };
export type KilnHeat = {
  bellows: Readonly<Record<Sector, BellowsMode>>;
  fractures: Readonly<Record<Sector, KilnSeam>>;
  carriers: Readonly<Record<string, number>>;
  glazeFaults: number;
  notice: string;
};

const recipes = { west: [[48, 67], [31, 50]], east: [[40, 58], [57, 76]], north: [[57, 78], [44, 65]] } as const;
export function kilnBand(sector: Sector, layers: number, dry = false) {
  const band = recipes[sector][Math.min(1, layers)]!, shift = dry ? sector === 'east' ? -4 : 4 : 0;
  return { low: band[0] + shift, high: band[1] + shift };
}

export function newKilnHeat(dry: boolean): KilnHeat {
  const seam = (temperature: number): KilnSeam => ({ temperature: dry ? temperature - 5 : temperature, layers: 0, phase: 'bare', seatedAt: 0 });
  return { bellows: { west: 0, east: 0, north: 0 }, fractures: { west: seam(35), east: seam(42), north: seam(39) },
    carriers: {}, glazeFaults: 0, notice: 'Take two sheets from the bench’s green edge under cover. Then match the target heat at each seam.' };
}

function setSeam(state: KilnHeat, sector: Sector, seam: KilnSeam, notice: string) {
  return { ...state, fractures: { ...state.fractures, [sector]: seam }, notice };
}

export function kilnStrikeWindow(seam: KilnSeam, tick: number) {
  return seam.phase === 'bonding' && tick - seam.seatedAt >= 57 && tick - seam.seatedAt <= 201;
}

function strike(state: KilnHeat, sector: Sector, tick: number): KilnHeat {
  const seam = state.fractures[sector], label = labelSector(sector);
  if (seam.phase === 'warped') return setSeam(state, sector, { ...seam, phase: 'bare' }, `${label} peeled clean. Reseat the failed coat inside its heat band.`);
  if (seam.phase !== 'bonding') return state;
  if (!kilnStrikeWindow(seam, tick)) return { ...state, notice: 'The sheet is still wet. Wait for its pale strike line.' };
  const layers = (seam.layers + 1) as 1 | 2;
  return setSeam(state, sector, { ...seam, layers, phase: layers === 2 ? 'sealed' : 'bare' },
    layers === 2 ? `${label} seam sealed. Its heat can no longer reach the rumbling chamber.`
      : `${label} undercoat held. Read the new topcoat band before setting another sheet.`);
}

function seat(state: KilnHeat, actor: KilnActor, sector: Sector, tick: number, dry: boolean): KilnHeat {
  const seam = state.fractures[sector], { low, high } = kilnBand(sector, seam.layers, dry);
  if (seam.phase === 'warped') return { ...state, notice: 'Strike the warped sheet to peel it off before seating a replacement.' };
  if (seam.phase !== 'bare') return state;
  const held = state.carriers[actor.id] ?? 0;
  if (!held) return { ...state, notice: 'Pick up a sheet at the forming bench before you try the seam.' };
  if (seam.temperature < low || seam.temperature > high) return { ...state,
    notice: `${labelSector(sector)} needs ${low}–${high} heat. ${seam.temperature < low ? 'Stoke' : 'Draw air through'} its bellows.` };
  return setSeam({ ...state, carriers: { ...state.carriers, [actor.id]: held - 1 } }, sector,
    { ...seam, phase: 'bonding', seatedAt: tick }, 'Sheet seated. Keep it in band and strike when the pale line appears.');
}

function advanceKilnHeat(state: KilnHeat, tick: number, dry: boolean): KilnHeat {
  const fractures = { ...state.fractures };
  let faults = state.glazeFaults, notice = state.notice;
  for (const sector of kilnSectors) {
    const seam = fractures[sector], mode = state.bellows[sector];
    const drift = ((dry ? 32 : 36) - seam.temperature) * .0015;
    const leakage = sector === 'north' ? Number(state.bellows.west === 1) + Number(state.bellows.east === 1) : Number(state.bellows.north === 1);
    const force = mode === 1 ? .164 : mode === 2 ? -.157 : 0;
    const temperature = bounded(seam.temperature + drift + leakage * .014 + (seam.phase === 'sealed' ? 0 : force), 20, 97);
    const band = kilnBand(sector, seam.layers, dry);
    const failed = seam.phase === 'bonding' && (temperature < band.low - 1.7 || temperature > band.high + 1.7 || tick - seam.seatedAt > 201);
    if (failed) {
      faults++;
      notice = `${labelSector(sector)} coat warped. Strike it free and keep the earlier layers.`;
    }
    fractures[sector] = { ...seam, temperature, phase: failed ? 'warped' : seam.phase };
  }
  return { ...state, fractures, notice, glazeFaults: faults };
}

export function stepKilnHeat(state: KilnHeat, party: readonly KilnActor[], tick: number, dry: boolean): KilnHeat {
  state = advanceKilnHeat(state, tick, dry);
  const touched = new Set<string>();
  for (const actor of party) {
    const seam = nearestSector(actor, kilnStations.seams), fan = nearestSector(actor, kilnStations.bellows);
    if (actor.interact && kilnDistance(actor, kilnStations.prep) <= 2.5 && Math.abs(actor.y) < 1.05) {
      state = { ...state, carriers: { ...state.carriers, [actor.id]: 2 },
        notice: 'Two sheets ready. Read the heat band at a seam before seating one.' };
    } else if (actor.interact && fan && !touched.has(`fan-${fan}`)) {
      touched.add(`fan-${fan}`);
      const mode = nextBellows(state.bellows[fan]);
      state = { ...state, bellows: { ...state.bellows, [fan]: mode }, notice: `${labelSector(fan)} bellows set to ${fanNames[mode]}.` };
    } else if (seam && !touched.has(seam) && (actor.interact || actor.attack)) {
      touched.add(seam);
      state = actor.attack ? strike(state, seam, tick) : seat(state, actor, seam, tick, dry);
    }
  }
  return state;
}
