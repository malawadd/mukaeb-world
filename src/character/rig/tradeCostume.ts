import { Group } from 'three';
import { defaultAppearance, type MukaebAppearance } from '../appearance';
import type { createMukaeb } from './character';
import { box, cylinder } from './geometry';

type Rig = ReturnType<typeof createMukaeb>;
const fabrics = {
  foreman: ['ochre', 'sand', '#866850', '#b29e77'],
  scout: ['sage', 'copper', '#497d77', '#cfbd95'],
  tanner: ['original', 'warm-light', '#844e37', '#c98961'],
  apron: ['ochre', 'copper', '#bd6129', '#ffbe58'],
  weaver: ['indigo', 'brown', '#4c3d87', '#efb767'],
  porter: ['sage', 'deep', '#5a7140', '#d8ae59'],
  lampwright: ['sage', 'sand', '#387c76', '#d8b166'],
  banker: ['indigo', 'warm-light', '#40506a', '#e6c57e'],
  jeweler: ['original', 'brown', '#72516d', '#c9dad4'],
  mint: ['indigo', 'copper', '#536a73', '#e9ad65'],
  cutter: ['sage', 'deep', '#578a86', '#9ad9d1'],
  factor: ['ochre', 'sand', '#ad694a', '#f0bd73'],
} as const;

export type TradeCostume = keyof typeof fabrics;

const faces = ['sand', 'brown', 'copper', 'warm-light', 'deep', 'lavender', 'sand', 'brown'] as const;
const ribbons = ['#d99a60', '#6eada2', '#a480a9', '#e7ba6f', '#b57572', '#99b6ca', '#b1ac73', '#bf8d5b'];
export function tradeAppearance(role: TradeCostume, variant?: number): MukaebAppearance {
  const [paletteId, skinToneId] = fabrics[role];
  if (variant !== undefined) return { ...defaultAppearance, outfitId: 'traveler', paletteId,
    skinToneId: faces[variant], eyeStyleId: (['oval', 'almond', 'round', 'sparkle'] as const)[variant % 4],
    markingId: variant % 3 === 0 ? 'freckles' : variant % 3 === 1 ? 'scar' : 'none' };
  return { ...defaultAppearance, outfitId: 'traveler', paletteId, skinToneId,
    eyeStyleId: ['factor', 'porter', 'banker'].includes(role) ? 'almond' : 'round' };
}

export function dressTradeCharacter(rig: Rig, role: TradeCostume, variant?: number) {
  const core = rig.root.getObjectByName('rigid-cube')!.parent!;
  const costume = new Group();
  costume.name = `market-${role}`;
  core.add(costume);
  const [, , body, trim] = fabrics[role];
  const band = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, tilt = 0) => {
    const piece = box(costume, [w, h, d], [x, y, z], color);
    piece.rotation.z = tilt;
  };
  if (variant !== undefined) {
    const tone = ribbons[variant], side = variant % 2 === 0 ? -1 : 1;
    band(.39, .25, .12, side * .57, 1.66, .86, tone, side * .18);
    band(.11, .11, .06, side * .59, 1.69, .94, '#f5d99f', Math.PI / 4);
    band(.20, .44, .13, side * .77, 1.48, .63, tone, side * -.23);
  }
  if (role === 'foreman' || role === 'scout' || role === 'tanner') {
    // Wrap outside the traveler's corner guards and rivets.
    band(1.75, .18, 1.74, 0, 1.58, 0, body);
    if (role === 'foreman') {
      band(1.66, .10, .53, 0, 1.55, .88, trim);
      band(1.48, .17, .11, .03, -.36, .61, body, -.39);
      for (const x of [-.4, -.27, -.14]) band(.057, .33, .09, x, -.48, .69, trim, -.14);
    } else if (role === 'scout') {
      band(1.43, .23, 1.44, -.07, 1.74, -.09, trim, -.06);
      band(.38, .86, .19, -.71, 1.32, .22, trim, -.13);
      band(1.52, .24, .09, 0, -.15, .58, body, .16);
    } else {
      for (const side of [-1, 1]) band(.55, .83, .12, side * .30, -.42, .58, body, side * .05);
      band(1.30, .12, .14, 0, -.26, .65, trim);
      band(.61, .34, .08, -.19, -.59, .69, '#c0946a');
    }
  } else if (role === 'porter') {
    band(1.55, .96, .61, 0, -.28, -.97, '#724031');
    band(1.62, .34, .68, 0, -.03, -.99, body);
    const roll = cylinder(costume, .24, 1.98, [0, .36, -1.12], '#ebaf60', 10);
    roll.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      band(.58, .86, .11, side * .36, -.40, .62, body, side * .07);
      band(.47, .29, .12, side * .41, -.63, .74, '#85954a');
      band(.46, .084, .13, side * .41, -.52, .78, trim);
      band(.094, .17, .06, side * .41, -.61, .85, '#83502c');
      band(.135, .91, .72, side * .43, -.24, -1, '#442b2b');
      const binding = cylinder(costume, .25, .128, [side * .62, .36, -1.12], '#96462e', 10);
      binding.rotation.z = Math.PI / 2;
    }
    band(1.36, .165, .10, 0, -.33, .80, '#8e4d2f', .48);
    band(.215, .20, .05, .23, -.21, .875, '#ffc454', .48);
    band(.118, .105, .034, .23, -.21, .91, '#884629', .48);
    band(1.76, .20, 1.72, 0, 1.56, 0, '#304e42');
    band(1.92, .095, 1.89, 0, 1.69, 0, trim);
    band(1.35, .255, 1.32, 0, 1.84, -.04, body);
  } else if (role === 'weaver' || role === 'jeweler') {
    band(1.75, .23, 1.74, 0, 1.59, 0, body);
    band(1.43, .19, 1.43, -.08, 1.78, -.10, trim, -.05);
    band(1.43, .24, .08, -.01, -.37, .64, body, .42);
    for (const offset of [-.06, .07]) band(1.38, .036, .04, .02, -.38 + offset, .71, trim, .42);
    if (role === 'weaver') {
      band(1.69, .18, .22, 0, 1.61, .83, '#7767b0', .09);
      band(1.57, .04, .13, -.02, 1.74, .92, '#f3c37d', .09);
      band(.26, .26, .12, .54, 1.66, 1, '#ffcb65', Math.PI / 4);
      band(.13, .13, .05, .54, 1.66, 1.07, '#108892', Math.PI / 4);
      band(1.16, .25, .09, -.044, -.58, .70, '#393472', .35);
      band(.23, .23, .11, .48, -.16, .78, trim, Math.PI / 4);
      for (let i = 0; i < 4; i++) {
        band(.055, .26 + .035 * i, .07, -.64 + i * .07, -.79, .76, trim);
        band(.043, .29 + .041 * i, .055, .62 + i * .063, 1.42, .95, i % 2 ? trim : '#9276c3');
      }
    } else band(.29, .29, .10, .47, -.20, .75, '#90c9c1', Math.PI / 4);
  } else if (role === 'banker' || role === 'mint') {
    // The brim meets the mint crown at 1.68, clear of the head at 1.65.
    band(1.83, .12, 1.69, 0, 1.62, 0, trim);
    cylinder(costume, .78, role === 'mint' ? .22 : .4, [0, 1.79, -.04], body, 8);
    band(1.21, .15, .12, 0, -.62, .58, body);
    band(.29, .25, .06, .46, -.27, .62, trim, Math.PI / 4);
    if (role === 'banker') band(.23, .58, .09, -.08, -.30, .60, trim, -.09);
    else for (const x of [-.37, .37]) band(.40, .12, .10, x, 1.65, .75, '#598f87');
  } else {
    band(1.15, .70, .12, 0, -.41, .59, body);
    band(1.32, .10, .15, 0, -.64, .63, '#644639');
    for (const side of [-1, 1]) band(.12, .37, .08, side * .41, -.005, .60, trim, side * -.28);
    band(.42, .26, .06, -.25, -.47, .69, trim);
    band(1.75, .14, 1.64, 0, 1.59, -.04, trim);
    if (role === 'apron') {
      band(1.26, .37, .09, 0, -.69, .67, '#ab5027');
      band(1.39, .13, .10, 0, -.29, .72, '#66362c');
      band(.24, .21, .12, 0, -.29, .794, trim);
      band(.135, .104, .05, 0, -.29, .865, '#683426');
      for (const side of [-1, 1]) {
        band(.418, .302, .12, side * .36, -.604, .76, '#833e23');
        band(.438, .12, .14, side * .36, -.50, .81, '#e28739');
        band(.063, .066, .028, side * .36, -.56, .89, '#ffe190');
        band(.11, .11, .09, side * .38, -.13, .68, '#ffe08a', Math.PI / 4);
      }
      band(1.68, .126, 1.66, 0, 1.711, -.022, '#873f2d');
      band(.128, .43, .1, -.71, 1.82, .62, '#fff0b8', -.22);
    } else if (role === 'cutter' || role === 'lampwright') {
      for (const x of [-.38, .38]) {
        band(.48, .35, .13, x, 1.59, .82, '#383e41');
        band(.34, .22, .08, x, 1.60, .92, role === 'cutter' ? '#86c3c1' : '#e0ac57');
      }
      if (role === 'lampwright') band(.22, .28, .11, .72, -.50, .57, '#ffd080');
    } else if (role === 'factor') {
      band(1.48, .20, 1.44, 0, 1.76, -.1, body);
      for (let i = 0; i < 3; i++) band(.07, .39, .09, .05 + i * .16, -.39, .70, trim, -.13);
    }
  }
}
