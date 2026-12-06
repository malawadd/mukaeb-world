import { box, finish, placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { tutorialLayout, type TutorialState } from '../sim';

type Point = { x: number; y: number; z: number };
const oak = 0x77503c;
const cedar = 0x996646;
const linen = 0xcfa77a;
const brass = 0xe9ad58;
const russet = 0xb64937;
const teal = 0x367d7f;
const pale = 0xf4d498;

const timber = (x: number, y: number, z: number, w: number, h: number, d: number, color = oak) =>
  craft(x, y, z, w, h, d, color, 'timber', 'dressed');
const tile = (x: number, y: number, z: number, w: number, h: number, d: number, color = teal) =>
  craft(x, y, z, w, h, d, color, 'tile', 'dressed');
export const lamp = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0) =>
  finish(box(x, y, z, w, h, d, color, yaw), 'lamp', 'dressed');

function mark(x: number, z: number, w: number, d: number, color: number, yaw = 0) {
  return craft(x, .021, z, w, .008, d, color, 'tile', 'dressed', yaw);
}


function dummy(hit: boolean): CubeArt[] {
  return [
    timber(0, 0, 0, .58, .105, .44), timber(0, .08, 0, .12, .97, .15), timber(0, .73, 0, .90, .15, .13, cedar),
    craft(0, .61, 0, .43, .43, .24, hit ? pale : linen, 'cloth', 'dressed'),
    craft(0, .74, -.126, .445, .075, .049, russet, 'cloth', 'dressed'),
    craft(0, 1.04, 0, .274, .28, .23, linen, 'cloth', 'dressed'),
    craft(0, 1.26, 0, .351, .067, .30, cedar, 'timber', 'dressed'),
    ...[-1, 1].flatMap((x) => [craft(x * .391, .675, 0, .18, .235, .198, linen, 'cloth', 'dressed'),
      craft(x * .32, .728, .011, .039, .145, .182, pale, 'cloth')]),
  ];
}

function receiver(hit: boolean): CubeArt[] {
  return [
    tile(0, 0, 0, .61, .13, .55, 0x87796c), timber(0, .09, .03, .105, .98, .12),
    tile(0, .58, 0, .68, .68, .17), tile(0, .65, -.082, .52, .532, .051, 0xe5c591),
    tile(0, .75, -.12, .32, .335, .045, russet),
    lamp(0, .83, -.146, .14, .155, .02, hit ? 0xffe39c : 0xf7bb79),
  ];
}

function runner(iced: boolean): CubeArt[] {
  return [
    timber(0, .10, 0, .61, .164, .52, cedar), timber(0, .25, 0, .108, .61, .125),
    ...[-1, 1].flatMap((side) => [-1, 1].map((z) => tile(side * .27, .015, z * .18, .14, .205, .195, oak))),
    tile(0, .54, 0, .54, .48, .24, iced ? 0x8fd3df : 0x4c8f94),
    tile(0, .62, -.123, .39, .326, .027, 0xc0cab9),
    lamp(0, .69, -.14, .19, .184, .027, iced ? 0xc8ffff : 0x85c8d1, Math.PI / 4),
  ];
}

function lantern(lit: boolean): CubeArt[] {
  return [
    tile(0, 0, 0, .46, .14, .46, 0xab9072), timber(0, .10, .16, .116, 1.51, .116),
    timber(0, 1.39, 0, .133, .098, .33),
    tile(0, .88, 0, .315, .071, .305, brass), tile(0, 1.205, 0, .315, .064, .305, brass),
    ...[-.117, .117].flatMap((x) => [-.117, .117].map((z) => timber(x, .94, z, .057, .298, .057))),
    lit ? lamp(0, .96, 0, .183, .232, .18, 0xffb65f) : tile(0, .93, 0, .177, .079, .17, 0x776857),
    ...(lit ? [lamp(0, 1.048, 0, .09, .12, .09, 0xffe6a3)] : []),
  ];
}

function rest(): CubeArt[] {
  return [
    tile(0, 0, 0, .72, .125, .62, 0x9f8372), tile(0, .111, 0, .54, .178, .46),
    tile(0, .28, 0, .60, .09, .49, 0x86a69f), tile(0, .37, 0, .385, .053, .31, 0x386877),
    lamp(0, .418, 0, .281, .017, .211, 0x86cbda),
  ];
}

function catchTray(hit: boolean): CubeArt[] {
  return [
    timber(0, 0, 0, .93, .11, .90), tile(0, .10, 0, .87, .075, .82, linen),
    tile(0, .174, 0, .72, .031, .69, hit ? brass : russet),
    ...[-1, 1].flatMap((side) => [tile(side * .425, .13, 0, .084, .15, .85, cedar),
      tile(0, .13, side * .401, .82, .15, .087, cedar),
      lamp(side * .164, .211, 0, .055, .028, .23, pale, side * Math.PI / 4)]),
  ];
}

function correctStance(state: TutorialState) {
  const point = state.stage === 'strike' ? tutorialLayout.strikeStart
    : state.stage === 'ember' || state.stage === 'frost' ? tutorialLayout.magicStart
      : state.stage === 'lantern' ? tutorialLayout.lanternStart
        : state.stage === 'practice' && state.magic.selected === 'clay-orb' ? tutorialLayout.lobStart : undefined;
  if (!point) return [];
  const rim = state.lesson === 'sword' ? 0x9d503d : 0x316867;
  return [mark(point.x, point.z, .96, .185, rim, point.yaw), mark(point.x, point.z, .86, .073, pale, point.yaw)];
}

export function trainingTargets(state: TutorialState) {
  const parts: CubeArt[] = [];
  for (const id of ['dummy', 'receiver', 'runner', 'lantern', 'rest', 'lob'] as const) {
    const target = state.targets[id];
    if (!target.active) continue;
    const hit = target.hitTick !== null && state.tick - target.hitTick < 13;
    const props = id === 'dummy' ? dummy(hit) : id === 'receiver' ? receiver(hit || target.lit)
      : id === 'runner' ? runner(target.slowUntil > state.tick) : id === 'lantern' ? lantern(target.lit)
        : id === 'lob' ? catchTray(hit) : rest();
    placeBoxes(parts, { ...target, yaw: id === 'dummy' ? -.6 : 0 }, props);
  }
  return [...parts, ...correctStance(state)];
}

export function shadow(at: Point, width: number): CubeArt[] {
  return [{ ...box(at.x + .09, at.y + .009, at.z + .08, width * 1.3, .008, width * .79, 0x715644, -.40),
    alpha: .30, shape: 'dressed' }];
}
