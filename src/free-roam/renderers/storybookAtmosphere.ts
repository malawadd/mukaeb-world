import { worldWind } from '../basinWind';
import { classicAppearance, type EnvironmentTime } from '../environment';
import type { RoamFrame } from '../sceneTypes';
import { DAY_TICKS, dayAt } from '../sim/npcWork';
import { groundHeight } from '../sim/terrain';
import type { RoamSnapshot } from '../sim/types';
import { blendColor } from './artPalette';
import { hash, type CubeArt } from './cubeArt';
import { airProfiles, insideAir, lightProfiles } from './environmentPalette';
import { cisternLamps, spillway } from './storybookCistern';
import { colors, craft } from './storybookKit';
import { collectSpineMotion } from './spineMotionArt';
import { windVanes } from './storybookLandscape';
import { basinLamps, shadeStalls } from './storybookSettlements';

const atmosphereStops = [
  { at: 0, phase: 0 }, { at: .17, phase: 1 }, { at: .53, phase: 1 }, { at: .67, phase: 2 },
  { at: .82, phase: 3 }, { at: .92, phase: 3 }, { at: 1, phase: 0 },
] as const;

const previews: Record<Exclude<EnvironmentTime, 'live'>, ReturnType<typeof dayAt>> = {
  dawn: dayAt(0), noon: dayAt(.35 * DAY_TICKS), sunset: dayAt(.67 * DAY_TICKS), night: dayAt(.85 * DAY_TICKS),
};

function visualDay(world: RoamSnapshot, time: EnvironmentTime = 'live') {
  return time === 'live' ? world.life.day : previews[time];
}

export function appearanceLightKey(world: RoamSnapshot, frame: RoamFrame) {
  const { lighting, sky, time } = frame.environment ?? classicAppearance;
  if (world.zone === 'cistern') return `cistern:${lighting}`;
  const phase = time === 'live' ? Math.floor(world.life.day.progress * 1920) : time;
  return `basin:${lighting}:${sky}:${phase}`;
}

export function storybookAtmosphere(world: RoamSnapshot, frame: RoamFrame) {
  const { lighting, sky, time } = frame.environment ?? classicAppearance;
  const light = lightProfiles[lighting];
  if (world.zone === 'cistern') return {
    ...insideAir, ...light.inside, lanterns: 1, fogNear: 19, fogFar: 67,
    sunDirection: lightProfiles.classic.sunDirection, overheadFace: light.insideFaces,
  };

  const air = airProfiles[sky];
  const cycle = visualDay(world, time);
  const index = atmosphereStops.findIndex(({ at }) => at >= cycle.progress);
  const from = atmosphereStops[Math.max(0, index - 1)], to = atmosphereStops[Math.max(0, index)];
  const t = from === to ? 0 : (cycle.progress - from.at) / (to.at - from.at);
  const a = light.outside[from.phase], b = light.outside[to.phase];
  const color = (key: 'ambientSky' | 'ambientGround' | 'sun' | 'tint') => blendColor(a[key], b[key], t);
  const intensity = (key: 'ambientIntensity' | 'sunIntensity') => a[key] + (b[key] - a[key]) * t;
  const airColor = (key: 'sky' | 'skyHorizon' | 'fog') => blendColor(air.outside[from.phase][key], air.outside[to.phase][key], t);
  return {
    sky: airColor('sky'), skyHorizon: airColor('skyHorizon'), fog: airColor('fog'), ambientSky: color('ambientSky'),
    ambientGround: color('ambientGround'), sun: color('sun'), ambientIntensity: intensity('ambientIntensity'),
    sunIntensity: intensity('sunIntensity'), tint: color('tint'), lanterns: cycle.lanterns, fogNear: air.near, fogFar: air.far,
    sunDirection: light.sunDirection, overheadFace: light.faces,
  };
}

type WeatherVisibility = (x: number, z: number, radius?: number, y?: number) => boolean;
const alwaysVisible: WeatherVisibility = () => true;
const dustSites = [[-6, 15], [34, -23], [43, -48], [92, -110], [59, 122], [66, 32]];

export const lampSites = {
  basin: basinLamps.map(([x, z]) => {
    const base = groundHeight(x, z);
    return { x, y: base + 2.035, z, base };
  }),
  cistern: cisternLamps.map(([x, z]) => ({ x, y: 1.31, z, base: 0 })),
};

function lanterns(boxes: CubeArt[], world: RoamSnapshot, frame: RoamFrame, visible: WeatherVisibility) {
  const indoors = world.zone === 'cistern';
  const strength = indoors ? .95 : visualDay(world, frame.environment?.time).lanterns;
  if (strength < .08) return;
  for (const { x, y, z } of lampSites[world.zone]) {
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
  lanterns(pieces, world, frame, visible);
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
  collectSpineMotion(pieces, world, frame, visible);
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
