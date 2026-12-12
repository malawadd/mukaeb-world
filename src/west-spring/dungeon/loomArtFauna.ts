import { shade, type CubeArt, placeBoxes } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, pottery } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam, chevron } from './orchardArtKit';
import { diamond, floor, loomColors as p, loomGroup } from './loomArtKit';
import { loomLayout as layout } from './loomLayout';
import type { LoomMoth, LoomState } from './loomState';

const mica = [0xc6e7e9, 0xebbfd2, 0x76bbed, 0xf0cdb7, 0xb3d7b7];

function mothWings(moth: LoomMoth, tick: number, reduced: boolean) {
  const tell = moth.mode === 'tell', sweep = moth.mode === 'sweep', perch = moth.mode === 'perch';
  const beat = reduced ? 0 : Math.sin(tick * (sweep ? .47 : .31));
  const width = tell ? 1.49 : sweep ? .84 : perch ? .61 : 1.05;
  const fan = tell ? .49 : sweep ? -.69 : perch ? -.86 : beat * .30;
  const flex = tell ? beat * .16 + .23 : perch ? .74 : beat * .89;
  const plates: CubeArt[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const fraction = i / 5, upper = i < 4, tilt = (fraction - .35) * 1.03;
    const span = (upper ? 1.54 + .27 * Math.sin(i * 1.17) : .88 + .45 * (1 - fraction)) * width;
    const from = { x: side * .15, y: upper ? .12 : .064, z: .18 - fraction * .363 };
    const to = { x: side * span, y: .13 + flex * span * .69 + (upper ? .20 : -.15) + (tell ? (1 - fraction) * .42 : 0),
      z: -.87 + fraction * 2.03 - fan * (1 - fraction * .22) };
    const thin = beam(from, to, .48 - fraction * .102, .074, mica[i % mica.length], 'salt');
    plates.push({ ...thin, riseX: side * .17, shape: 'dressed' },
      beam({ ...from, y: from.y + .028 }, { ...to, y: to.y + .026 }, .046, .037,
        tell && i % 2 === 0 ? p.amber : p.brass, tell && i % 2 === 0 ? 'lamp' : 'tile'));
    const tips = { ...to, y: to.y - .038 };
    plates.push(craft(tips.x, tips.y, tips.z, .158, .059, .191, tell ? p.amber : shade(mica[i % mica.length], 1.15),
      tell ? 'lamp' : 'salt', 'outcrop', side * (tilt + .42)));
  }
  return plates;
}

function mothBody(moth: LoomMoth, tick: number, reduced: boolean) {
  const y = moth.y + (reduced || moth.mode === 'perch' ? 0 : Math.sin(tick * .071) * .114);
  const body: CubeArt[] = [];
  body.push(craft(0, -.076, -.03, .37, .33, .62, p.honey, 'tile', 'outcrop'),
    craft(0, -.116, .267, .29, .30, .25, p.copper, 'tile', 'outcrop'),
    craft(0, -.112, -.392, .32, .285, .39, p.umber, 'tile', 'outcrop'),
    craft(0, -.136, -.66, .236, .245, .47, p.honey, 'tile', 'outcrop'),
    craft(0, -.027, .142, .27, .23, .34, p.cream, 'salt', 'outcrop'));
  for (const side of [-1, 1]) {
    const eye = moth.mode === 'tell' ? p.amber : p.ink;
    body.push(craft(side * .10, .033, .386, .118, .146, .093, eye, moth.mode === 'tell' ? 'lamp' : 'tile', 'dressed'),
      beam({ x: side * .072, y: .153, z: .38 }, { x: side * .39, y: .27, z: .78 }, .037, .044, p.umber, 'tile'),
      beam({ x: side * .35, y: .26, z: .75 }, { x: side * .45, y: .34, z: .85 }, .065, .052, p.honey, 'tile'));
    for (let i = 0; i < 3; i++) body.push(beam({ x: side * .097, y: -.073, z: -.25 + i * .18 },
      { x: side * (.28 + i * .021), y: -.30, z: -.38 + i * .20 }, .039, .043, p.timber));
  }
  body.push(...mothWings(moth, tick, reduced));
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { ...moth, y, yaw: moth.yaw }, body);
  return loomGroup('prism-moth-flight', moth, boxes, y);
}

function mothPath(state: LoomState, reduced: boolean) {
  const { moth, tick } = state;
  const target = moth.target === 'diffuser' ? layout.receivers.diffuser : state.mirrors.find(mirror => mirror.id === moth.target);
  if (!target || moth.mode !== 'sweep' && moth.mode !== 'tell') return [];
  const boxes: CubeArt[] = [];
  const tint = moth.target === 'diffuser' ? p.celadon : p.rust;
  const yaw = Math.atan2(target.x - moth.x, target.z - moth.z), pulse = reduced ? 1 : .5 + .5 * Math.sin(tick * .19);
  for (let i = 0; i < 5; i++) {
    const u = i / 5 + .04;
    boxes.push(...chevron({ x: moth.x + (target.x - moth.x) * u, z: moth.z + (target.z - moth.z) * u },
      yaw, floor, tint, .51).map(part => ({ ...part, alpha: .37 + pulse * .28 })));
  }
  boxes.push(...diamond(target, tint, 1.10, .116));
  return [loomGroup('moth-sweep-warning', target, boxes, 0, true)];
}

export function mothPerches() {
  return layout.perches.map((at, index) => {
    const boxes = [...pottery(at.x, 0, at.z, .66, index % 2 ? p.honey : p.celadon),
      craft(at.x, .58, at.z, .19, 1.78, .18, p.timber, 'timber', 'dressed'),
      craft(at.x, 2.37, at.z, .74, .11, .50, p.copper, 'tile', 'dressed'),
      craft(at.x, 2.47, at.z, .51, .09, .36, p.amber, 'tile', 'dressed')];
    return loomGroup(`moth-pollen-perch-${index}`, at, boxes, 1.67);
  });
}

export function prismMoth(state: LoomState, reduced: boolean) {
  return [mothBody(state.moth, state.tick, reduced), ...mothPath(state, reduced)];
}

function crewArt(id: 'izel' | 'idris', pose: Position & { yaw: number }, tick: number, walk: boolean, reduced: boolean) {
  const helper = id === 'izel', parts: CubeArt[] = [], motion = reduced ? 0 : Math.sin(tick * (walk ? .24 : .079) + (helper ? 1.4 : 0));
  const headwear = [craft(0, 2.04, -.045, 1.44, .23, 1.30, helper ? p.cobalt : p.cream, 'cloth', 'dressed'),
    craft(0, 2.19, -.136, 1.02, .18, .90, helper ? p.ink : p.honey, 'cloth', 'dressed')];
  for (const side of [-1, 1]) {
    headwear.push(craft(side * .26, 2.085, .60, .115, .09, .072, p.brass, 'tile', 'dressed'));
    if (helper) headwear.push(craft(side * .173, 1.59, .732, .24, .089, .092, p.brass, 'tile', 'dressed'),
      craft(side * .172, 1.62, .786, .149, .066, .063, p.sky, 'tile', 'dressed'));
  }
  paintCitizen(parts, pose, helper ? p.cobalt : p.celadon, helper ? 0xba8769 : 0xa57157,
    { stride: walk ? motion * .56 : 0, wave: walk ? 0 : .11 + motion * .092, working: !walk, headwear });
  const kit = [craft(0, .160, .32, .56, .55, .18, helper ? p.cream : p.teak, 'cloth', 'dressed')];
  if (!walk) kit.push(craft(.66, .91 + motion * .067, .38, .30, .056, .18, helper ? p.lens : p.honey, 'tile', 'dressed', .3));
  placeBoxes(parts, pose, kit);
  return loomGroup(`worker-${id}`, pose, parts, 1.27);
}

export function loomCrew(state: LoomState, reduced: boolean) {
  const inspect: Point = layout.stations.inspect;
  const glaze = { x: inspect.x + 1.65, z: inspect.z + 1.71, y: 0, yaw: -2.29 };
  const working = state.helper.job && layout.stations[state.helper.job];
  const goal = working || layout.helper;
  const enRoute = Math.hypot(goal.x - state.helper.x, goal.z - state.helper.z) > .52;
  return [crewArt('izel', state.helper, state.tick, enRoute, reduced), crewArt('idris', glaze, state.tick, false, reduced)];
}
