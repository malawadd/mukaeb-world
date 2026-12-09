function fade(low: number, high: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

export function expansionHeight(x: number, z: number, base: number) {
  const west = fade(28, 41, -x) * fade(19, 34, z) * (1 - fade(89, 103, z)) * (1 - fade(91, 107, -x));
  const east = fade(51, 66, x) * fade(-28, -21, z) * (1 - fade(78, 89, z)) * (1 - fade(103, 111, x));
  let y = base * (1 - Math.max(west, east));
  const ridge = fade(67, 82, x) * (1 - fade(105, 116, x)) * fade(-64, -55, z) * (1 - fade(-14, -9, z));
  const shelf = Math.min(16.5, Math.max(0, (-z - 16) * .64));
  y += (shelf - y) * ridge;
  // The shoulders close the views from the working streets and leave open ways into each district.
  const rims = [[-108, 69, 14, 32, 22], [111, 43, 15, 22, 24], [108, -51, 14, 16, 38],
    [-99, -53, 16, 14, 37], [66, -59, 17, 19, 28], [-50, 119, 17, 21, 16], [45, 122, 21, 18, 21]];
  for (const [px, pz, w, d, h] of rims) {
    const outline = Math.hypot((x - px) / w, (z - pz) / d);
    const wall = h * (1 - fade(.21, 1, outline));
    y = Math.max(y, wall * (1 - .74 * Math.max(east, west)));
  }
  const kilnBench = fade(94, 97.5, x) * (1 - fade(108, 115, x)) * fade(34, 37, z) * (1 - fade(57, 62, z));
  y *= 1 - kilnBench;
  const bridges = [[42.75, 6.8], [55.5, 7.2], [74.75, 6.6]];
  const crossing = Math.max(...bridges.map(([center, width]) => 1 - fade(width / 2 - .2, width / 2 + .8, Math.abs(z - center))));
  const reedCanal = (1 - fade(1.5, 2.75, Math.abs(x + 64.5))) * fade(37, 39, z) * (1 - fade(84, 86, z));
  y -= .84 * reedCanal * (1 - crossing);
  const dryingBank = fade(-83, -80, x) * (1 - fade(-74, -71, x)) * fade(63, 66.5, z) * (1 - fade(71.5, 74, z));
  y += 1.35 * dryingBank;
  return y;
}
