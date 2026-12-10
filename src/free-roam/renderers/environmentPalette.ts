import type { EnvironmentStyle } from '../environment';

type Light = {
  ambientSky: number; ambientGround: number; sun: number; ambientIntensity: number; sunIntensity: number; tint: number;
};
type Air = { sky: number; skyHorizon: number; fog: number };
type Phases<Values> = readonly [dawn: Values, day: Values, dusk: Values, night: Values];
type FacePalette = { lift: number; tint: number; shade: number };
type LightProfile = {
  outside: Phases<Light>; inside: Light; faces: FacePalette; insideFaces: FacePalette;
  sunDirection: readonly [number, number, number];
};
type AirProfile = { outside: Phases<Air>; near: number; far: number };

const light = (ambientSky: number, ambientGround: number, sun: number, ambientIntensity: number, sunIntensity: number, tint: number): Light =>
  ({ ambientSky, ambientGround, sun, ambientIntensity, sunIntensity, tint });
const air = (sky: number, skyHorizon: number, fog: number): Air => ({ sky, skyHorizon, fog });

export const insideAir = air(0x332b2e, 0x3c3033, 0x493836);

export const lightProfiles: Record<EnvironmentStyle, LightProfile> = {
  classic: {
    outside: [
      light(0xb8d5f0, 0xbc826a, 0xffce92, .78, 1.32, 0xfae8d9),
      light(0xc0dff4, 0xbd876a, 0xffd9ab, .77, 1.42, 0xfaf1e6),
      light(0xb0bce3, 0xb48d80, 0xf8b17d, .77, 1.01, 0xf4dcd4),
      light(0x91aeff, 0x7374a6, 0x90b6ff, .56, .40, 0x819ada),
    ],
    inside: light(0xefd1b7, 0x9b736f, 0xffd29d, .79, .86, 0xefbc9f),
    faces: { lift: 0, tint: 0xffffff, shade: 1 }, insideFaces: { lift: 0, tint: 0xffffff, shade: 1 },
    sunDirection: [-50, 85, 35],
  },
  sunlit: {
    outside: [
      light(0xdeefff, 0xdba890, 0xffd1a1, .99, 1.24, 0xffede2),
      light(0xd7efff, 0xe7bda2, 0xffedcf, 1.05, 1.25, 0xfffaf1),
      light(0xd9e9ff, 0xe5a38d, 0xffc087, .94, 1.05, 0xffe6da),
      light(0xa4c3ff, 0x899cb9, 0xa6cbff, .64, .44, 0x90addd),
    ],
    inside: light(0xffead2, 0xbf947e, 0xffdb9f, .95, .80, 0xffd5b9),
    faces: { lift: .24, tint: 0xfffaf1, shade: .76 }, insideFaces: { lift: .15, tint: 0xfffbf5, shade: .86 },
    sunDirection: [-67, 103, -72],
  },
  saltglass: {
    outside: [
      light(0xd6ebff, 0xc1c6ba, 0xffe6c6, 1.07, 1.01, 0xf1f6fc),
      light(0xd9eeff, 0xced7d0, 0xfff6e5, 1.12, 1.07, 0xf4fbff),
      light(0xd0dfff, 0xbecad2, 0xffd0b1, 1.02, .90, 0xe7eefb),
      light(0x91c3ff, 0x8098ba, 0xa1dbff, .68, .41, 0x94b3e5),
    ],
    inside: light(0xe6ebdc, 0xb1ad99, 0xffd9aa, .92, .79, 0xf4dac1),
    faces: { lift: .35, tint: 0xeffbff, shade: .65 }, insideFaces: { lift: .18, tint: 0xf4fdff, shade: .80 },
    sunDirection: [48, 112, -83],
  },
  honey: {
    outside: [
      light(0xe2dcff, 0xdca17a, 0xffc07d, .99, 1.25, 0xffe6d4),
      light(0xe9e0ff, 0xe8b388, 0xffd39c, .98, 1.37, 0xffefd8),
      light(0xdaceff, 0xd5a18c, 0xffad71, .96, 1.25, 0xffdece),
      light(0xb2a8ff, 0x98759c, 0xbaaeff, .64, .43, 0xa399df),
    ],
    inside: light(0xf5dfcc, 0xb58c75, 0xffc481, .93, .89, 0xffc79e),
    faces: { lift: .20, tint: 0xfff1f8, shade: .86 }, insideFaces: { lift: .13, tint: 0xfff3ec, shade: .88 },
    sunDirection: [-87, 38, -108],
  },
};

export const airProfiles: Record<EnvironmentStyle, AirProfile> = {
  classic: {
    outside: [air(0x759db5, 0xe1b8a4, 0xc3b5b5), air(0x6ca8c7, 0xb9d1d6, 0xa3bec4),
      air(0x817f9e, 0xc7a09a, 0xb5a2b0), air(0x253950, 0x59738c, 0x516783)], near: 65, far: 292,
  },
  sunlit: {
    outside: [air(0x64b4d8, 0xffcfad, 0xc2d9e1), air(0x47b9df, 0xd6efed, 0xc9e0df),
      air(0x807fb4, 0xffb694, 0xe5c4c3), air(0x18314f, 0x547fa3, 0x557391)], near: 118, far: 333,
  },
  saltglass: {
    outside: [air(0x6c9fd3, 0xf0dadd, 0xcddce8), air(0x639de0, 0xe6f2f3, 0xcde1eb),
      air(0x748dc7, 0xe2c8d4, 0xc2cee4), air(0x243255, 0x6b87aa, 0x647a9c)], near: 54, far: 299,
  },
  honey: {
    outside: [air(0x8e92c5, 0xffc69e, 0xdfb2aa), air(0x809acf, 0xffdfb5, 0xe2c7c2),
      air(0x866b9f, 0xffae83, 0xd0a4b1), air(0x302748, 0x777195, 0x776681)], near: 66, far: 303,
  },
};
