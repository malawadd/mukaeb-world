import { washInfluence } from '../sim/spineGeology';
import { springBankInfluence } from '../sim/westSpringTerrain';
import { hash, shade } from './cubeArt';

export function blendColor(from: number, to: number, amount: number) {
  const t = Math.max(0, Math.min(1, amount));
  const mix = (shift: number) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

export function sandTone(x: number, z: number, scale = 25) {
  const u = (x + z * .23) / scale, v = (z - x * .23) / (scale * .83);
  const left = Math.floor(u), back = Math.floor(v);
  const tx = u - left, tz = v - back;
  const across = tx * tx * (3 - 2 * tx), along = tz * tz * (3 - 2 * tz);
  const near = hash(left, back, 713) * (1 - across) + hash(left + 1, back, 713) * across;
  const far = hash(left, back + 1, 713) * (1 - across) + hash(left + 1, back + 1, 713) * across;
  return near + (far - near) * along;
}

function ease(min: number, max: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

const strata = [
  { depth: -6, color: 0xab6a50 }, { depth: 2, color: 0xb77452 }, { depth: 6, color: 0xc98760 },
  { depth: 10, color: 0xa85f46 }, { depth: 13, color: 0xbf7c55 }, { depth: 17, color: 0xd29769 },
  { depth: 22, color: 0xb37151 }, { depth: 25, color: 0xa65e4b }, { depth: 28, color: 0xc6855e },
  { depth: 34, color: 0xda9e6e }, { depth: 38, color: 0xb87855 }, { depth: 41, color: 0xa35d46 },
  { depth: 45, color: 0xbd7853 }, { depth: 50, color: 0xd39a6b }, { depth: 57, color: 0xd8a779 },
];

function rockColor(depth: number) {
  let lower = strata[0];
  for (let index = 1; index < strata.length; index++) {
    const upper = strata[index];
    if (depth <= upper.depth + .45) return blendColor(lower.color, upper.color, ease(upper.depth - 1, upper.depth + .45, depth));
    lower = upper;
  }
  return lower.color;
}

export function terrainColor(x: number, z: number, y: number, slope = 0) {
  const tone = sandTone(x, z), drift = sandTone(x - 73, z + 44, 13);
  const grain = .95 + .061 * tone + .039 * drift;
  let sand = blendColor(0xd3a675, 0xe9c79b, ease(.16, .9, tone));
  const wash = washInfluence(x, z) * (1 - ease(.45, .98, slope));
  sand = blendColor(sand, blendColor(0xbda180, 0xc9b18c, drift), wash * .75);
  const salt = Math.hypot((x - 64) * .81, (z - 119) * 1.27);
  const crust = (1 - ease(15, 59, salt)) * (1 - ease(.8, 4, y));
  sand = blendColor(sand, blendColor(0xd8d1af, 0xead7c8, drift), crust * (.85 + tone * .15));
  const canyon = (1 - ease(14, 56, Math.hypot(x - 26, z + 45))) * (1 - ease(7, 14, y));
  sand = blendColor(sand, 0xbd8d66, canyon * .43);
  const offset = .036 * x - .018 * z + (tone - .5) * 1.15;
  const rock = rockColor(y + offset);
  const exposure = ease(2.8, 9, y) * (.42 + ease(.08, .82, slope) * .56);
  const springs = springBankInfluence(x, z, drift) * (1 - ease(.43, .91, slope));
  const bank = blendColor(0x747851, 0xa19d62, tone);
  return shade(blendColor(blendColor(sand, rock, exposure), bank, springs * .83), grain);
}
