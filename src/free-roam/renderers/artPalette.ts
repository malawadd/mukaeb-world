import { hash, shade } from './cubeArt';

export function blendColor(from: number, to: number, amount: number) {
  const t = Math.max(0, Math.min(1, amount));
  const mix = (shift: number) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

const sandstone = [0xab7355, 0xbb8360, 0x9d684f, 0xc28d67, 0xa8745e, 0xb17d61];

function sandTone(x: number, z: number) {
  const u = (x + z * .23) / 12, v = (z - x * .23) / 10;
  const left = Math.floor(u), back = Math.floor(v);
  const tx = u - left, tz = v - back;
  const across = tx * tx * (3 - 2 * tx), along = tz * tz * (3 - 2 * tz);
  const near = hash(left, back, 713) * (1 - across) + hash(left + 1, back, 713) * across;
  const far = hash(left, back + 1, 713) * (1 - across) + hash(left + 1, back + 1, 713) * across;
  return near + (far - near) * along;
}

export function terrainColor(x: number, z: number, y: number) {
  const coarse = sandTone(x, z);
  const grain = .953 + .088 * coarse + .026 * hash(Math.floor(x), Math.floor(z), 3198);
  if (y >= 1.7) {
    const band = Math.floor((y + .35 * Math.sin(x * .12 + z * .15)) / 1.85);
    return shade(sandstone[Math.max(0, band) % sandstone.length], grain);
  }
  const salt = Math.hypot((x - 58) * .79, (z - 114) * 1.16);
  const basin = blendColor(0xb88868, 0xd2a376, coarse * .52);
  const mineral = 0xcac7ac;
  if (salt < 52) {
    const edge = Math.max(0, 1 - salt / 52);
    const channel = .12 * Math.sin(x * .15 + Math.sin(z * .11)) + .07 * Math.sin(z * .32 - x * .12);
    return shade(blendColor(basin, mineral, (edge * 1.35 + channel) * .90), grain);
  }
  const canyon = Math.max(0, 1 - Math.hypot(x - 20, z + 27) / 52);
  return shade(blendColor(basin, 0xa86e55, canyon * .48), grain);
}
