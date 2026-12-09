import { animalGuide, animalTide, newAnimalRoom, stepAnimalRoom, type AnimalRoom } from './roomsAnimal';
import type { RoomActor, RoomGuide } from './roomsLayout';
import { newWaterRoom, stepWaterRoom, waterGuide, type WaterRoom } from './roomsWater';

export { animalHome, animalShelters, animalStations, waterStations } from './roomsLayout';
export { waterTargets } from './roomsWater';
export { inSpillLane } from './roomsAnimal';
export type { RoomActor, RoomGuide } from './roomsLayout';
export type { WaterRoom } from './roomsWater';
export type { AnimalRoom, PupBehavior } from './roomsAnimal';

export type RoomsState = {
  room: 'water' | 'animal' | 'complete';
  water: WaterRoom;
  animal: AnimalRoom;
  tick: number;
  partySize: number;
};

export const createRooms = (dry = false): RoomsState => ({ room: 'water', water: newWaterRoom(dry),
  animal: newAnimalRoom(0, dry), tick: 0, partySize: 1 });

export function stepRooms(previous: RoomsState, party: readonly RoomActor[], tick: number): RoomsState {
  if (previous.room === 'complete') return previous;
  const input = { ...previous, tick, partySize: party.length };
  if (input.room === 'water') {
    const water = stepWaterRoom(input.water, party, tick);
    return water.round === 2 ? { ...input, water, animal: newAnimalRoom(tick, water.dry), room: 'animal' } : { ...input, water };
  }
  const animal = stepAnimalRoom(input.animal, party, tick);
  return { ...input, animal, room: animal.pup.behavior === 'rescued' ? 'complete' : input.room };
}

export function roomsGuide(state: RoomsState, actor: RoomActor): RoomGuide {
  if (state.room === 'water') return waterGuide(state.water, actor, state.tick, state.partySize);
  return animalGuide(state.animal, actor, state.tick);
}

export const roomTide = (state: RoomsState, tick = state.tick) => animalTide(state.animal, tick);
