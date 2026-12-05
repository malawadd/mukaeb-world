export type Surface = {
  id: string; x: number; z: number; y: number; w: number; d: number; thickness: number;
  axis?: 'x' | 'z'; toY?: number;
};

function deck(id: string, x: number, z: number, w: number, d: number, y: number): Surface {
  return { id, x, z, w, d, y, thickness: .36 };
}

function ramp(id: string, x: number, z: number, w: number, d: number, axis: 'x' | 'z', y: number, toY: number): Surface {
  return { ...deck(id, x, z, w, d, y), axis, toY };
}

export const SPINE_SURFACES: readonly Surface[] = [
  deck('court-roof-west', -40, 3, 8, 8, 5.4),
  deck('court-roof-east', -24, 3, 8, 8, 5.4),
  deck('court-roof-bridge', -32, 3, 8, 3, 5.4),
  ramp('court-ramp', -40, 13, 3.6, 12, 'z', 5.4, 0),
  deck('canyon-west-terrace', 11.5, -35.7, 6, 7, 10.8),
  deck('canyon-skybridge', 23, -35.7, 17, 3.4, 10.8),
  deck('canyon-upper', 34.5, -35.7, 6, 7, 10.8),
  ramp('canyon-west-ramp', 11.5, -48.1, 3.3, 17.8, 'z', 0, 10.8),
  ramp('canyon-east-ramp', 46.5, -37, 18, 2.8, 'x', 10.8, 0),
  deck('ridge-lookout', 111, -130, 8, 6, 43),
  ramp('ridge-ramp', 112, -118.5, 3.4, 17, 'z', 43, 38),
  deck('ridge-mid-roost', 99, -146, 7, 6, 50),
  deck('ridge-high-roost', 140, -148, 9, 7, 58),
  deck('northwatch-shelf', -128, -97, 8, 6, 35.8),
  ramp('northwatch-ramp', -128, -86, 3.6, 16, 'z', 35.8, 22.4),
  deck('east-hoist', 76, 18, 8, 7, 7.2),
  ramp('east-ramp', 75.5, 7.75, 3.5, 13.5, 'z', 0, 7.2),
  deck('glasswind-terrace', 77, 126, 8, 7, 4.8),
  ramp('glasswind-ramp', 86, 127, 10, 3.4, 'x', 4.8, 0),
  deck('west-spring-deck', -128, 91, 8, 7, 27.2),
  ramp('west-spring-ramp', -128, 99.5, 3.6, 10, 'z', 27.2, 26.3),
];

export function surfaceTop(surface: Surface, x: number, z: number) {
  if (!surface.axis || surface.toY === undefined) return surface.y;
  const progress = surface.axis === 'x' ? (x - surface.x) / surface.w + .5 : (z - surface.z) / surface.d + .5;
  return surface.y + (surface.toY - surface.y) * Math.max(0, Math.min(1, progress));
}
