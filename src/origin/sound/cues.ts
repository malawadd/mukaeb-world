export const cueWindows = {
  evening: [0, 55],
  doorwayWind: [0, 7],
  breath: [9.4, 10.8],
  firstCry: [17.1, 18.85],
  cradle: [19.6, 31],
  footsteps: [31.42, 38.12],
  embrace: [43, 55],
  courtyard: [55, 60],
} as const;

export type ClipName = 'air' | 'wind' | 'linen' | 'breath' | 'newborn' | 'step' | 'bird'
  | 'a3' | 'c4' | 'd4' | 'e4' | 'g4' | 'a4';

type SoundCue = { at: number; clip: ClipName; gain: number; pan?: number; rate?: number };

export const originCues: readonly SoundCue[] = [
  { at: 2.4, clip: 'linen', gain: .26, pan: -.32 },
  { at: 8.85, clip: 'linen', gain: .40, pan: -.24 },
  { at: cueWindows.breath[0], clip: 'breath', gain: .35, pan: -.18 },
  { at: 12.6, clip: 'linen', gain: .27, pan: -.22 },
  { at: 15.5, clip: 'breath', gain: .41, pan: -.12, rate: 1.09 },
  { at: cueWindows.firstCry[0], clip: 'newborn', gain: .56, pan: -.07 },
  { at: cueWindows.cradle[0], clip: 'linen', gain: .32, pan: -.14 },
  { at: 20.5, clip: 'c4', gain: .24, pan: -.32 },
  { at: 21.81, clip: 'e4', gain: .26, pan: -.15 },
  { at: 23.11, clip: 'g4', gain: .24, pan: .11 },
  { at: 25.4, clip: 'a4', gain: .24, pan: .29 },
  { at: 26.92, clip: 'e4', gain: .15, pan: -.18 },
  { at: 29.01, clip: 'd4', gain: .13, pan: .11 },
  { at: 31.42, clip: 'step', gain: .28, pan: .62, rate: .91 },
  { at: 31.95, clip: 'step', gain: .34, pan: .54, rate: .98 },
  { at: 32.43, clip: 'step', gain: .23, pan: .47, rate: .90 },
  { at: 35.73, clip: 'step', gain: .46, pan: .39, rate: 1.06 },
  { at: 36.05, clip: 'step', gain: .43, pan: .32, rate: 1.13 },
  { at: 36.37, clip: 'step', gain: .46, pan: .26, rate: .97 },
  { at: 36.74, clip: 'step', gain: .49, pan: .20, rate: 1.08 },
  { at: 37.12, clip: 'step', gain: .40, pan: .11, rate: 1.15 },
  { at: 37.56, clip: 'step', gain: .29, pan: .06, rate: .87 },
  { at: 40.64, clip: 'linen', gain: .23, pan: .15 },
  { at: 43.03, clip: 'a3', gain: .23, pan: -.25 },
  { at: 44.21, clip: 'c4', gain: .22, pan: -.14 },
  { at: 45.42, clip: 'linen', gain: .22, pan: -.02 },
  { at: 45.53, clip: 'e4', gain: .24, pan: .08 },
  { at: 47.02, clip: 'a4', gain: .26, pan: .18 },
  { at: 48.90, clip: 'g4', gain: .20, pan: .24 },
  { at: 50.96, clip: 'c4', gain: .25, pan: -.20 },
  { at: 51.03, clip: 'e4', gain: .15, pan: -.02 },
  { at: 51.34, clip: 'g4', gain: .14, pan: .23 },
  { at: 55.31, clip: 'bird', gain: .31, pan: .38 },
  { at: 56.55, clip: 'bird', gain: .20, pan: -.45, rate: .86 },
  { at: 57.62, clip: 'step', gain: .20, pan: -.06, rate: 1.28 },
  { at: 58.31, clip: 'step', gain: .21, pan: .15, rate: 1.21 },
];
