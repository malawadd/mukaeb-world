import { ZONE_BLOCKS } from '../sim/layout';
import { basinSpringArt } from '../districts/design/basinSpringArt';
import { springLowerOasisArt } from '../districts/design/springLowerOasisArt';
import type { DistrictMode } from '../districts/model';
import { spineStructureSolids } from '../sim/spineStructures';
import { storybookSolid } from '../sim/storybookSolids';
import type { Monument, Zone } from '../sim/types';
import { aqueductArt } from './aqueductArt';
import { aqueductCourtArt } from './aqueductCourtArt';
import { finish, hash, shade, type CubeArt } from './cubeArt';
import { fieldSetArt } from './fieldSetArt';
import { fieldWaymarks } from './fieldWaymarks';
import { freightYardArt } from './freightYardArt';
import { spineDeckArt } from './spineDeckArt';
import { spineDistrictArt } from './spineDistrictArt';
import { cisternApproach, cisternInterior } from './storybookCistern';
import { colors, craft, type PropGroup } from './storybookKit';
import { landscapeArt } from './storybookLandscape';
import { settlementArt } from './storybookSettlements';
import { workstationArt } from './workstationArt';
import { westSpringRills } from './westSpringFlow';
import { westSpringFlumeArt } from './westSpringFlume';
import { westSpringWorkyard } from './westSpringWorkyard';

export type { PropGroup } from './storybookKit';

const { sandstone, terra, pale, grout, darkStone, deepGlaze, glaze, warmGlaze, oldTimber, lintel, ochre, linen } = colors;

function dressShelter(block: Monument, art: CubeArt[]) {
  const { x, y, z, w, h, d, color, id } = block;
  const front = z + d * .5;
  art.push(craft(x, y, z, w + .13, .25, d + .15, grout, 'stone', 'dressed'));
  art.push(craft(x, y + h - .46, z + .055, w + .11, .15, d + .13, pale, 'stone', 'dressed'));
  art.push(craft(x, y + .14, front + .04, w * .32, h * .71, .11, lintel, 'timber', 'dressed'));
  art.push(craft(x, y + h * .72, front + .09, w * .38, .17, .32, oldTimber, 'timber'));
  art.push(craft(x, y + .042, front + .19, w * .49, .105, .37, sandstone, 'stone', 'dressed'));
  for (const side of [-1, 1]) {
    const at = x + w * .345 * side;
    art.push(craft(at, y + h * .53, front + .06, w * .135, .57, .12, darkStone, 'brick'));
    art.push(craft(at, y + h * .50, front + .11, w * .148, .105, .20, glaze, 'tile', 'dressed'));
    art.push(craft(at, y + h * .70, front + .11, w * .154, .095, .19, terra, 'brick'));
    for (const split of [-1, 1]) {
      art.push(craft(at + w * .041 * split, y + h * .56, front + .13, w * .022, .42, .055, oldTimber, 'timber'));
    }
    art.push(craft(x + side * w * .38, y + .31, front + .015, .4, .42, .17, shade(color, .88), 'brick'));
  }
  if (id.includes('workshop') || id.includes('east-store')) {
    art.push(craft(x, y + 2.6, front + .95, w * .78, .09, 1.88, linen, 'cloth'));
    art.push(craft(x, y + 2.43, front + 1.86, w * .76, .18, .087, deepGlaze, 'cloth'));
    for (const side of [-1, 1]) art.push(craft(x + side * w * .39, y, front + 1.77, .15, 2.63, .15, oldTimber, 'timber'));
  }
}

function dressEscarpment(block: Monument, art: CubeArt[]) {
  const { x, y, z, w, h, d } = block;
  for (let i = 0; i < 6; i++) {
    const shift = (hash(i, Math.floor(x), 22) - .5) * w * .12;
    const base = y + h * i / 6;
    const tone = [terra, sandstone, grout, sandstone, pale, terra][i];
    const span = w * (.88 + .08 * hash(i, Math.floor(z), 8));
    art.push(craft(x + shift, base, z + d * .493, span, .19 + hash(i, 17, 5) * .34, d * .083, tone, 'stone', 'outcrop'));
    art.push(craft(x - w * .493, base + .08, z + shift * .3, w * .071, .18 + hash(i, 13, 7) * .22, d * .84, shade(tone, .92), 'stone', 'outcrop'));
  }
  art.push(craft(x + w * .045, y + h - .04, z - d * .027, w * .74, .24, d * .72, shade(sandstone, 1.05), 'stone', 'outcrop'));
}

function dressBlock(block: Monument, zone: Zone): PropGroup {
  const { x, y, z, w, h, d, color, kind, id } = block;
  const art: CubeArt[] = [finish(block, kind === 'rock' ? 'stone' : kind === 'roof' || kind === 'trim' ? 'tile' : 'brick')];
  if (kind === 'building' && h > 1.5) dressShelter(block, art);
  else if (kind === 'building') {
    art.push(craft(x, y + h, z, w * .87, .074, d * .77, deepGlaze, 'tile', 'dressed'));
    art.push(craft(x, y + h + .078, z, w * .75, .018, d * .61, warmGlaze, 'water', 'dressed'));
    art.push(craft(x, y + h + .087, z - d * .34, w * .93, .145, .13, pale, 'stone'));
  }

  if (kind === 'roof' && zone === 'basin') {
    art.push(craft(x, y - .068, z, w + .07, .11, d + .07, shade(color, .71), 'tile', 'dressed'));
    art.push(craft(x - w * .035, y + h, z, w * .88, .075, d * .90, shade(color, 1.14), 'tile', 'dressed'));
  }
  if (kind === 'rock') dressEscarpment(block, art);
  if (kind === 'wall' && h > 3 && !id.includes('dark-door')) {
    art.push(craft(x, y + h * .24, z, w + .055, .11, d + .055, pale, 'stone', 'dressed'));
    art.push(craft(x, y + h * .73, z, w + .07, .22, d + .075, zone === 'cistern' ? deepGlaze : shade(color, .80), 'tile', 'dressed'));
  }
  if (id.includes('flag')) {
    art.push(craft(x + .62, y + h - .95, z, 1.22, .81, .084, linen, 'cloth'));
    art.push(craft(x + .64, y + h - .72, z + .054, .28, .11, .046, deepGlaze, 'cloth'));
    art.push(craft(x, y + h, z, .54, .09, .52, ochre, 'tile', 'dressed'));
  }
  if (id.includes('beacon')) {
    art.push(craft(x, y + h - .5, z, w * 1.47, .15, d * 1.47, pale, 'stone', 'dressed'));
    art.push(craft(x, y + h, z, w * .69, .38, d * .69, ochre, 'tile', 'dressed'));
  }
  return { id, x, y, z, boxes: art, roof: kind === 'roof' && zone === 'cistern' };
}

const all: Record<Zone, readonly PropGroup[]> = {
  basin: [...ZONE_BLOCKS.basin.filter((block) => !storybookSolid(block)).map((block) => dressBlock(block, 'basin')),
    ...settlementArt, ...cisternApproach, ...landscapeArt, ...fieldSetArt.basin, ...fieldWaymarks,
    ...spineStructureSolids.filter(({ id }) => id !== 'spine-spring-hall').map((block) => dressBlock(block, 'basin')), ...spineDeckArt, ...spineDistrictArt,
    ...aqueductArt, ...aqueductCourtArt, ...freightYardArt, ...workstationArt, ...basinSpringArt, ...springLowerOasisArt,
    ...westSpringRills, ...westSpringFlumeArt, ...westSpringWorkyard],
  cistern: [...ZONE_BLOCKS.cistern.filter((block) => !storybookSolid(block)).map((block) => dressBlock(block, 'cistern')),
    ...cisternInterior, ...fieldSetArt.cistern],
};

const courseClearance = new Map<DistrictMode, ReadonlySet<string>>([
  ['court', new Set(['spine-yard-shade', 'court-aqueduct-shade-0', 'court-aqueduct-shade-1', 'court-waterfront-trees-0',
    'court-waterfront-trees-4', 'spine-stall-orange'])],
  ['east', new Set(['east-old-cargo', 'east-road-shade', 'spine-east-box-row'])],
  ['canyon', new Set(['spine-lower-gauge', 'spine-cistern-service-shed'])],
]);
const joinedClearance = new Set([...courseClearance.values()].flatMap((items) => [...items]));

export function placeArt(zone: Zone, mode?: DistrictMode) {
  if (!mode || zone !== 'basin') return all[zone];
  const cleared = mode === 'joined' ? joinedClearance : courseClearance.get(mode);
  return cleared ? all[zone].filter(({ id }) => !cleared.has(id)) : all[zone];
}
