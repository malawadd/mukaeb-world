export const reedmereChannel = { x: -64.5, north: 38.4, south: 85.3, width: 3.85 } as const;

export const reedmereCrossings = [
  { id: 'garden', z: 42.75, width: 6.8 },
  { id: 'market', z: 55.5, width: 7.2 },
  { id: 'drying', z: 74.75, width: 6.6 },
] as const;

export const reedmereWetReaches = reedmereCrossings.map(({ z, width }, index) => ({
  from: index === 0 ? reedmereChannel.north : reedmereCrossings[index - 1].z + reedmereCrossings[index - 1].width / 2,
  to: z - width / 2,
})).concat({ from: reedmereCrossings[2].z + reedmereCrossings[2].width / 2, to: reedmereChannel.south });
