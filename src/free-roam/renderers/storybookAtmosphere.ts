import { worldWind } from '../basinWind';
import type { RoamFrame } from '../sceneTypes';
import { groundHeight } from '../sim/terrain';
import type { RoamSnapshot } from '../sim/types';
import { blendColor } from './artPalette';
import { hash, type CubeArt } from './cubeArt';
import { cisternLamps, spillway } from './storybookCistern';
import { colors, craft } from './storybookKit';
import { windVanes } from './storybookLandscape';
import { basinLamps, shadeStalls } from './storybookSettlements';

const day = {
  sky: 0x6ca8c7, skyHorizon: 0xb9d1d6, fog: 0xa3bec4,
  ambientSky: 0xc0dff4, ambientGround: 0xbd876a, sun: 0xffd9ab,
  ambientIntensity: .77, sunIntensity: 1.42, tint: 0xfaf1e6,
};
const dawn = {
  sky: 0x759db5, skyHorizon: 0xe1b8a4, fog: 0xc3b5b5,
  ambientSky: 0xb8d5f0, ambientGround: 0xbc826a, sun: 0xffce92,
  ambientIntensity: .78, sunIntensity: 1.32, tint: 0xfae8d9,
};
const dusk = {
  sky: 0x817f9e, skyHorizon: 0xc7a09a, fog: 0xb5a2b0,
  ambientSky: 0xb0bce3, ambientGround: 0xb48d80, sun: 0xf8b17d,
  ambientIntensity: .77, sunIntensity: 1.01, tint: 0xf4dcd4,
};
const night = {
  sky: 0x253950, skyHorizon: 0x59738c, fog: 0x516783,
  ambientSky: 0xb6d4f5, ambientGround: 0x777fa3, sun: 0xb6d7fc,
  ambientIntensity: .72, sunIntensity: .47, tint: 0x93a8d1,
};
const inside = {
  sky: 0x332b2e, skyHorizon: 0x3c3033, fog: 0x493836,
  ambientSky: 0xefd1b7, ambientGround: 0x9b736f, sun: 0xffd29d,
  ambientIntensity: .79, sunIntensity: .86, tint: 0xefbc9f,
};

const atmosphereStops = [
  { at: 0, palette: dawn }, { at: .17, palette: day }, { at: .53, palette: day },
  { at: .67, palette: dusk }, { at: .82, palette: night }, { at: .92, palette: night }, { at: 1, palette: dawn },
];

export function storybookAtmosphere(world: RoamSnapshot, _frame: RoamFrame) {
  if (world.zone === 'cistern') return { ...inside, lanterns: 1 };
  const { day: cycle } = world.life;
  const index = atmosphereStops.findIndex(({ at }) => at >= cycle.progress);
  const from = atmosphereStops[Math.max(0, index - 1)], to = atmosphereStops[Math.max(0, index)];
  const t = from === to ? 0 : (cycle.progress - from.at) / (to.at - from.at);
  const tint = (key: 'sky' | 'skyHorizon' | 'fog' | 'ambientSky' | 'ambientGround' | 'sun' | 'tint') =>
    blendColor(from.palette[key], to.palette[key], t);
  const intensity = (key: 'ambientIntensity' | 'sunIntensity') => from.palette[key] + (to.palette[key] - from.palette[key]) * t;
  return {
    sky: tint('sky'), skyHorizon: tint('skyHorizon'), fog: tint('fog'), ambientSky: tint('ambientSky'),
    ambientGround: tint('ambientGround'), sun: tint('sun'), ambientIntensity: intensity('ambientIntensity'),
    sunIntensity: intensity('sunIntensity'), tint: tint('tint'), lanterns: cycle.lanterns,
  };
}

type WeatherVisibility = (x: number, z: number, radius?: number, y?: number) => boolean;
const alwaysVisible: WeatherVisibility = () => true;
const dustSites = [[-6, 15], [34, -23], [43, -48], [92, -110], [59, 122], [66, 32]];

function lanterns(boxes: CubeArt[], world: RoamSnapshot, visible: WeatherVisibility) {
  const indoors = world.zone === 'cistern';
  const strength = indoors ? .95 : world.life.day.lanterns;
  if (strength < .08) return;
  for (const [x, z] of indoors ? cisternLamps : basinLamps) {
    const y = indoors ? 1.31 : groundHeight(x, z) + 2.035;
    if (!visible(x, z, 1, y)) continue;
    boxes.push({ ...craft(x, y, z, .455, .22, .436, colors.lamp, 'lamp', 'dressed'), alpha: strength });
  }
}

function flowingWater(boxes: CubeArt[], t: number, level: number, visible: WeatherVisibility) {
  const { x, z, bottom, top, width } = spillway;
  if (!visible(x, z, 12, (top + bottom) * .5)) return;
  for (let i = 0; i < 5 + level * 3; i++) {
    const lane = (hash(i, 2, 882) - .5) * width * .92;
    const travel = (hash(i, 5, 7743) + t * (.51 + hash(i, 1, 974) * .17)) % 1;
    const y = top - (top - bottom) * travel;
    const length = Math.min(1.06, top - y + .08) * (.49 + hash(i, 2, 5) * .6);
    const fade = Math.min(1, travel * 11, (1 - travel) * 11);
    boxes.push({ ...craft(x + lane, y, z + .755, .055 + hash(i, 9, 24) * .12, length, .019, 0xb5f2e1, 'lamp'), alpha: fade * .72 });
  }
}

export function collectWeather(world: RoamSnapshot, frame: RoamFrame, visible: WeatherVisibility = alwaysVisible): CubeArt[] {
  const pieces: CubeArt[] = [];
  lanterns(pieces, world, visible);
  if (world.zone === 'cistern') return pieces;

  const t = frame.reducedMotion ? 0 : frame.elapsed;
  const wind = worldWind(t);
  const level = frame.experimental ?? 0;
  for (const { x, z, height, span } of windVanes) {
    const y = groundHeight(x, z) + height;
    if (!visible(x, z, span, y)) continue;
    const yaw = wind.yaw + Math.sin(t * .47 + x) * .19;
    const dx = Math.cos(yaw), dz = -Math.sin(yaw);
    pieces.push(craft(x, y, z, span, .08, .076, colors.oldTimber, 'timber', undefined, yaw));
    pieces.push(craft(x - dx * span * .31, y - .29, z - dz * span * .31, span * .34, .48, .09, colors.linen, 'cloth', undefined, yaw));
    pieces.push(craft(x + dx * span * .34, y, z + dz * span * .34, span * .27, .31, .12, colors.glaze, 'tile', 'dressed', yaw));
  }
  for (const { x, z, color } of shadeStalls) {
    const y = groundHeight(x, z) + 2.14;
    if (!visible(x, z, 2, y)) continue;
    for (let i = -3; i <= 3; i++) {
      const ripple = Math.sin(t * 3.3 + x + i * .54) * wind.strength;
      pieces.push(craft(x + i * .42, y + ripple * .09, z + .866 + ripple * .076, .112, .18, .058,
        i % 2 === 0 ? color : colors.linen, 'cloth', undefined, ripple * .19));
    }
  }
  flowingWater(pieces, t, level, visible);
  if (frame.reducedMotion) return pieces;

  for (const [seed, [x, z]] of dustSites.entries()) {
    const y = groundHeight(x, z);
    if (!visible(x, z, 13, y)) continue;
    for (let i = 0; i < 2 + level * 6; i++) {
      const lifetime = (hash(i, seed, 6907) + t * .095) % 1;
      const dustX = x + (lifetime - .5) * 15 * Math.sin(wind.yaw) + (hash(i, seed, 38) - .5) * 5;
      const dustZ = z + (lifetime - .5) * 17 * Math.cos(wind.yaw) + (hash(i, seed, 33) - .5) * 6;
      const alpha = Math.sin(lifetime * Math.PI) * .23 * wind.strength;
      if (alpha < .055) continue;
      pieces.push({ ...craft(dustX, groundHeight(dustX, dustZ) + .16 + hash(i, seed, 66) * .34, dustZ,
        .54 + hash(i, seed, 481) * .88, .016, .45, 0xe6c5a2, 'lamp', 'outcrop', wind.yaw), alpha });
    }
  }
  return pieces;
}
