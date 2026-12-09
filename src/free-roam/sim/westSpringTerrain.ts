const headwaterShelves = [
  { x: -136, z: 91.6, width: 5.4, depth: 5.3, height: 26.1, fringe: 4.3 },
  { x: -127.35, z: 85.8, width: 4.6, depth: 4.1, height: 16.1, fringe: 3.8 },
  { x: -118.6, z: 87.3, width: 5.5, depth: 5.4, height: 5.5, fringe: 4.3 },
  { x: -117.25, z: 95.3, width: 4.9, depth: 3.1, height: 5.65, fringe: 2.6, apron: true },
  { x: -136.9, z: 99.8, width: 3.6, depth: 4.3, height: 25.32, fringe: 3.0, apron: false },
] as const;

const sandstoneShoulders = [
  { x: -151.8, z: 91.3, width: 13, depth: 15, crest: 40, taper: .22 },
  { x: -157.6, z: 103.6, width: 11, depth: 16, crest: 34, taper: -.27 },
  { x: -144.2, z: 80.4, width: 11, depth: 10, crest: 29, taper: .29 },
] as const;

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function westSpringHeight(x: number, z: number, elevation: number) {
  if (x < -172 || x > -88 || z < 67 || z > 134) return elevation;
  let result = elevation;
  for (const { x: center, z: bend, width, depth, crest, taper } of sandstoneShoulders) {
    const along = (z - bend) / depth;
    const across = (x - center) / width - along * taper + Math.sin(along * 7.3) * .09;
    const distance = Math.hypot(across, along) * .43 + Math.max(Math.abs(across), Math.abs(along)) * .57;
    const shoulder = .36 * (1 - smooth((distance - .39) / .71));
    const bluff = .39 * (1 - smooth((distance - .33) / .35));
    const crown = .25 * (1 - smooth((distance - .16) / .31));
    result = Math.max(result, crest * (shoulder + bluff + crown));
  }
  for (const shelf of headwaterShelves) {
    const gapX = Math.max(0, Math.abs(x - shelf.x) - shelf.width);
    const gapZ = Math.max(0, Math.abs(z - shelf.z) - shelf.depth);
    const eastShoulder = 'apron' in shelf && shelf.apron ? smooth((x + 124) / 2) : 1;
    const strength = (1 - smooth(Math.hypot(gapX, gapZ) / shelf.fringe)) * eastShoulder;
    result += (shelf.height - result) * strength;
  }
  const kitchenEdge = Math.max(0, Math.abs(x + 125.2) - 1.55);
  const kitchenEnd = Math.max(0, Math.abs(z - 97) - 3.05);
  const leaveKitchenLevel = 1 - smooth(Math.hypot(kitchenEdge, kitchenEnd) / 1.08);
  result += (elevation - result) * leaveKitchenLevel;
  const outboard = smooth((x + 123.9) / 5.2);
  const southFace = smooth((z - 96.0) / 6.4) * (1 - smooth((z - 127.2) / 6.6));
  const escarpment = 7.2 + Math.max(0, -117.4 - x) * 1.58;
  result -= Math.max(0, result - escarpment) * outboard * southFace;
  const lowCourtyard = 1 - smooth(Math.hypot(Math.max(0, Math.abs(x + 97.4) - 7.6), Math.max(0, Math.abs(z - 91.4) - 8.8)) / 4.2);
  return result + (.36 - result) * lowCourtyard;
}

export function springBankInfluence(x: number, z: number, noise: number) {
  if (x < -151 || x > -89 || z < 76 || z > 118) return 0;
  let shade = 0;
  for (const shelf of headwaterShelves) {
    const span = Math.hypot((x - shelf.x) / (shelf.width * 1.55), (z - shelf.z) / (shelf.depth * 1.48));
    shade = Math.max(shade, 1 - smooth((span - .63 + noise * .16) / .59));
  }
  const grove = Math.hypot((x + 97.5) / 11, (z - 97.5) / 15.5);
  return Math.max(shade, .86 * (1 - smooth((grove - .4 + noise * .15) / .65)));
}

export function springRoadApronHeight(x: number, z: number, elevation: number) {
  if (x < -120.3 || x > -111 || z < 94 || z > 110) return elevation;
  const apron = smooth((x + 120.3) / 2.1) * (1 - smooth((Math.abs(z - 101.65) - 1.75) / 6.2));
  const grade = Math.max(0, (-115.7 - x) * .52);
  return elevation + (grade - elevation) * apron;
}
