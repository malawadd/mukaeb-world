import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { vaultGroup } from './vaultStone';

type CrewPose = { x: number; z: number; yaw: number };
const copper = 0xb36444, brass = 0xf0bc79, indigo = 0x514263, soot = 0x443e49, ochre = 0xde9b52, cream = 0xe8cc9f;

function kilnWrap(narin: boolean): CubeArt[] {
  if (narin) return [craft(0, 2.05, -.10, 1.43, .17, 1.22, indigo, 'cloth', 'dressed'),
    craft(-.31, 2.19, -.14, .53, .26, .84, indigo, 'cloth', 'dressed'),
    craft(.46, 1.84, -.53, .15, .49, .19, 0x786195, 'cloth', 'dressed')];
  return [craft(0, 2.04, .10, 1.54, .15, 1.44, ochre, 'cloth', 'dressed'),
    craft(0, 2.16, -.05, 1.22, .22, 1.21, cream, 'cloth', 'dressed'),
    craft(0, 1.31, .59, 1.11, .28, .13, soot, 'cloth', 'dressed')];
}

function narinKit(): CubeArt[] {
  return [craft(0, .52, .32, .67, .59, .14, copper, 'tile', 'dressed'),
    craft(0, .42, .365, .74, .132, .14, soot, 'cloth', 'dressed'),
    ...[-.26, .26].map(x => craft(x, .88, .36, .098, .32, .15, brass, 'tile')),
    craft(.73, .32, .04, .18, .88, .13, soot, 'timber', 'dressed', .14),
    craft(.75, 1.18, .08, .43, .16, .21, brass, 'tile', 'dressed')];
}

function samiKit(tick: number, reduced: boolean): CubeArt[] {
  const drift = reduced ? 0 : Math.sin(tick * .13) * .072;
  return [craft(-.52, .63, .02, .31, .55, .60, copper, 'cloth', 'dressed'),
    craft(.845, .20, .30, .075, 2.28, .08, 0x815339, 'timber'),
    craft(1.205, 2.06, .30 + drift, .78, .33, .065, ochre, 'cloth', 'dressed', drift),
    craft(1.145, 2.13, .343 + drift, .64, .085, .032, cream, 'cloth', 'dressed', drift)];
}

export function kilnCrew(role: 'narin' | 'sami', at: CrewPose, tick: number, reduced: boolean, moving = false) {
  const narin = role === 'narin', pieces: CubeArt[] = [], boxes: CubeArt[] = [];
  const step = reduced ? 0 : Math.sin(tick * (moving ? .24 : .082));
  paintCitizen(pieces, { x: 0, y: 0, z: 0, yaw: 0 }, narin ? indigo : ochre, narin ? 0xb48160 : 0x916850,
    { stride: moving ? step * .58 : 0, wave: step * .09, working: true, headwear: kilnWrap(narin) });
  pieces.push(...(narin ? narinKit() : samiKit(tick, reduced)));
  placeBoxes(boxes, { ...at, y: 0 }, pieces);
  return vaultGroup(`ally-${role}`, at.x, at.z, boxes);
}
