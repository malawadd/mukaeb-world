import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import type { AnimalRoom } from './rooms';
import { vaultGroup } from './vaultStone';

export type VaultCompanionArt = {
  id?: string;
  role?: string;
  x: number;
  y?: number;
  z: number;
  yaw?: number;
};

function roofVane(basalt: boolean): CubeArt[] {
  if (basalt) {
    const forest = 0x47715b, bronze = 0xbd895a, light = 0xf1bd78;
    return [craft(0, 2.05, -.07, 1.38, .28, 1.24, forest, 'cloth', 'dressed'),
      craft(0, 2.21, -.23, 1.1, .18, .83, shade(forest, .84), 'cloth', 'dressed'),
      craft(0, 1.78, .67, 1.23, .14, .075, bronze, 'tile', 'dressed'),
      ...[-.24, .24].flatMap(x => [craft(x, 1.69, .725, .36, .31, .15, bronze, 'tile', 'dressed'),
        craft(x, 1.76, .81, .20, .18, .04, 0x294c4d, 'tile', 'dressed'),
        craft(x + .04, 1.81, .836, .067, .082, .028, light, 'lamp', 'dressed')]),
      craft(0, .47, -.60, .81, .72, .34, bronze, 'timber', 'dressed'),
      craft(.43, .48, -.38, .18, .64, .15, light, 'tile', 'dressed'),
      craft(.82, .87, .33, .11, .62, .12, bronze, 'tile')];
  }
  const purple = 0x73568e, ivory = 0xcfb090;
  return [craft(0, 2.03, -.07, 1.27, .27, 1.17, purple, 'cloth', 'dressed'),
    craft(.13, 2.21, -.28, .8, .19, .64, shade(purple, .86), 'cloth', 'dressed'),
    craft(-.43, 2.35, -.14, .13, .62, .14, 0xa77ab6, 'tile', 'outcrop', .4),
    craft(-.48, 2.52, -.18, .097, .49, .106, 0xcf94cb, 'tile', 'outcrop', -.2),
    craft(0, .92, .36, .83, .23, .18, purple, 'cloth', 'dressed'),
    craft(-.48, .53, -.22, .29, .47, .33, ivory, 'cloth', 'dressed'),
    craft(.79, .17, .32, .10, 2.02, .11, 0x614577, 'timber', 'dressed'),
    craft(.79, 2.18, .32, .27, .26, .26, 0xc79aef, 'lamp', 'outcrop')];
}

export function vaultCompanion(at: VaultCompanionArt, index: number, tick: number, reduced: boolean) {
  const basalt = /^(tovan|anchor|gate|sluice)/i.test(at.id ?? at.role ?? '') || index === 0;
  const x = at.x, y = at.y ?? 0, z = at.z, yaw = at.yaw ?? Math.PI;
  const local: CubeArt[] = [], adapt = { x: 0, y: 0, z: 0, yaw: 0 };
  const pulse = reduced ? 0 : Math.sin(tick * .079 + index * 2.2);
  paintCitizen(local, adapt, basalt ? 0x4b7b60 : 0x795a88, basalt ? 0xc68e6d : 0xaf765e,
    { stride: pulse * .26, wave: pulse * .045, working: true, toolHand: 1 });
  local.push(...roofVane(basalt));
  const bodyScale = basalt ? 1.12 : 1.04;
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw }, local.map(piece => ({ ...piece, x: piece.x * bodyScale, y: piece.y * bodyScale,
    z: piece.z * bodyScale, w: piece.w * bodyScale, h: piece.h * bodyScale, d: piece.d * bodyScale })));
  return vaultGroup(`ally-${at.id ?? index}`, x, z, boxes, y);
}

export function brineback(pup: AnimalRoom['pup'], tick: number, reduced: boolean) {
  const { x, y, z, yaw, behavior, fear } = pup;
  const walking = behavior === 'following' || behavior === 'retreat', scared = fear > 30;
  const step = reduced || !walking ? 0 : Math.sin(tick * (behavior === 'retreat' ? .43 : .26));
  const bob = Math.abs(step) * .09, tuck = scared ? .11 : 0;
  const mint = 0x78c6be, deep = 0x337f88, pale = 0xbce0cf, pearl = 0xffd196;
  const pieces: CubeArt[] = [craft(0, .32 + bob, 0, 1.28, .55, 1.65, mint, 'tile', 'outcrop'),
    craft(-.10, .62 + bob, -.04, 1.10, .42, 1.34, deep, 'tile', 'outcrop'),
    craft(0, .22 + bob, .77 - tuck, .86, .58, .76, pale, 'tile', 'outcrop'),
    craft(0, .31 + bob, 1.025 - tuck, .64, .23, .51, shade(mint, 1.13), 'tile', 'dressed'),
    craft(0, .32 + bob, 1.27 - tuck, .19, .14, .14, 0x45665e, 'tile', 'outcrop')];
  for (let i = 0; i < 4; i++) {
    const fin = Math.sin(i * 1.33) * .16, flicker = reduced ? 0 : Math.sin(tick * .085 + i * .83) * (scared ? .09 : .045);
    pieces.push({ ...craft(0, .84 + bob + fin + flicker, .50 - i * .365, .22 + i * .024, .45 - i * .055, .33,
      scared ? 0xfba573 : pearl, 'lamp', 'outcrop'), riseZ: -.23 });
  }
  for (const side of [-1, 1]) {
    for (const stride of [-1, 1]) {
      const lift = Math.max(0, step * stride * side) * .14;
      pieces.push(craft(side * .48, .015 + lift, stride * .43 + step * stride * side * .11, .32, .37, .36, pale, 'tile', 'outcrop'),
        craft(side * .48, .009 + lift, stride * .43 + step * stride * side * .11 + .14, .32, .10, .20, pearl, 'tile', 'dressed'));
    }
    pieces.push(craft(side * .34, .61 + bob, 1.092 - tuck, .14, .16, .08, 0x203740, 'tile', 'dressed'),
      craft(side * .31, .694 + bob, 1.135 - tuck, .042, .047, .014, 0xf9dca7, 'lamp'));
  }
  pieces.push({ ...craft(step * .12, .33 + bob, -1.02, .40, .24, .63, mint, 'tile', 'outcrop'), riseZ: .18 },
    { ...craft(step * .18, .41 + bob, -1.27, .39, .29, .38, pearl, 'lamp', 'outcrop'), riseZ: .17 });
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw }, pieces);
  return vaultGroup('brineback-pup', x, z, boxes, y);
}

export function allyPoses(stage: 'water' | 'animal' | 'boss', player?: Position): readonly VaultCompanionArt[] {
  const wander = player && player.z > 7;
  if (stage === 'water') return [{ id: 'tovan', role: 'anchor', x: wander ? -5.75 : -8.3, z: wander ? 9.4 : .35, yaw: Math.PI * .95 },
    { id: 'mira', role: 'breaker', x: wander ? 5.95 : 8.3, z: wander ? 9.2 : .35, yaw: Math.PI * 1.03 }];
  if (stage === 'animal') return [{ id: 'tovan', role: 'anchor', x: -8.95, z: .82, yaw: .51 },
    { id: 'mira', role: 'breaker', x: 8.95, z: -.72, yaw: -.63 }];
  return [{ id: 'tovan', role: 'anchor', x: 2.7, z: 6, yaw: Math.PI }, { id: 'mira', role: 'breaker', x: -2.5, z: 5.8, yaw: Math.PI }];
}
