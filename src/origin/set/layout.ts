export const originLayout = {
  room: { west: -3.5, east: 3.5, north: -3.55, south: 1.7 },
  cot: { x: -1.02, y: .47, z: -2.34, width: 1.36, depth: 1.68 },
  window: { x: -2.1, y: 1.82, z: -3.55, width: 1.26, height: 1.14 },
  bedsideLamp: { x: .43, y: .73, z: -2.83 },
} as const;

export const yardLayout = {
  bounds: { minX: -3.2, maxX: 4.13, minZ: 1.7, maxZ: 7.86 },
  spawn: { x: 2.4, y: 0, z: 1.7, yaw: 0 },
  bench: { x: 1.2, y: .48, z: 4.1, width: 1.48, depth: .49 },
  benchLantern: { x: .83, y: .51, z: 4.1 },
  gate: { x: 2.75, y: 0, z: 7.55 },
  lanternHook: { x: 3.57, y: 1.24, z: 7.76 },
} as const;

export const yardObstacles = [
  { minX: .46, maxX: 1.94, minZ: 3.85, maxZ: 4.35 },
  { minX: -2.95, maxX: -2.31, minZ: 4.78, maxZ: 5.4 },
  { minX: 3.65, maxX: 4.13, minZ: 5.86, maxZ: 6.47 },
  { minX: -2.74, maxX: -1.12, minZ: 6.255, maxZ: 6.845 },
] as const;
