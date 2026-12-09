import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam, chevron } from './orchardArtKit';
import { floor, localParts, loomColors as p, loomGroup } from './loomArtKit';
import { loomLayout as layout, loomLiftHold, loomLiftNotch, loomLiftTop, type LoomMark } from './loomLayout';
import type { LoomState } from './loomState';

function sampleTile(at: Point, y: number, amber: boolean, blue: boolean, scale: number, angle: number) {
  const shape: CubeArt[] = [craft(0, y, 0, .87 * scale, .136, .64 * scale, p.chalk, 'tile', 'dressed'),
    craft(0, y + .128, 0, .79 * scale, .046, .58 * scale, p.cream, 'tile', 'dressed')];
  const stamps = [amber, blue];
  for (const [index, filled] of stamps.entries()) {
    const x = (index - .5) * .41 * scale, tint = index ? p.sky : p.honey;
    shape.push(craft(x, y + .175, 0, .249 * scale, .023, .27 * scale, filled ? tint : p.plaster,
      filled ? 'lamp' : 'tile', 'dressed', Math.PI / 4));
    if (filled) shape.push(craft(x, y + .194, 0, .094 * scale, .030, .091 * scale, p.cream, 'lamp', 'dressed'));
  }
  return localParts(at, shape, angle);
}

function pressArt(state: LoomState, mark: LoomMark, reduced: boolean) {
  const amber = mark === 'amber', eye = layout.receivers[mark];
  const at = { x: eye.x + (amber ? 1.48 : 0), z: eye.z + (amber ? 0 : -1.56) };
  const tint = amber ? p.honey : p.sky, fixed = state.marks[mark];
  const processing = state.armed && state.lit.includes(mark) && !fixed && (state.phase === 'batch' || state.phase === 'proof');
  const press = reduced ? processing ? .69 : 0 : processing ? .64 + Math.sin(state.tick * .115) * .27 : 0;
  const plate = 1.62 - press * .56;
  const boxes: CubeArt[] = [];
  boxes.push(...localParts(at, [craft(0, plate + .24, 0, .28, 3.74 - plate - .24, .27, p.ink, 'timber', 'dressed'),
    craft(0, plate + .21, 0, .43, .26, .44, p.copper, 'tile', 'dressed'),
    craft(0, plate, .20, 1.12, .20, .76, p.brass, 'tile', 'dressed'),
    craft(0, plate + .051, .600, .92, .082, .057, processing ? tint : p.celadon, processing ? 'lamp' : 'tile', 'dressed')],
  amber ? -Math.PI / 2 : 0));
  if (amber && state.armed && (state.phase === 'proof' || state.phase === 'batch')) {
    boxes.push(...sampleTile({ x: at.x - .44, z: at.z }, 1.02, state.marks.amber, state.marks.blue, .95, -Math.PI / 2));
  }
  if (!reduced && processing) for (let i = 0; i < 3; i++) {
    const progress = (state.tick * .034 + i / 3) % 1;
    boxes.push(craft(at.x + (i - 1) * .168 - (amber ? .265 : 0), 1.11 + progress * .37,
      at.z + (amber ? 0 : .52), .055, .07, .052, shade(tint, 1.15), 'lamp', 'outcrop', i));
  }
  return loomGroup(`printwork-${mark}`, at, boxes, 1.68);
}

function liftMotion(state: LoomState) {
  const at = layout.stations.lift, y = .108 + state.lift * loomLiftTop, boxes: CubeArt[] = [];
  boxes.push(craft(0, y, 0, 2.13, .21, 1.86, p.timber, 'timber', 'dressed'),
    craft(0, y + .21, 0, 2.06, .092, 1.81, p.teak, 'timber', 'dressed'),
    craft(0, y + .11, .953, 2.20, .14, .076, p.celadon, 'tile', 'dressed'),
    craft(0, y + .097, .998, .33, .19, .06, p.brass, 'tile', 'dressed'));
  for (const side of [-1, 1]) {
    const x = side * .86;
    boxes.push(craft(x, y + .33, .632, .113, 4.65 - y - .35, .096, p.ink, 'tile', 'dressed'),
      craft(x, y + .33, -.630, .119, 4.65 - y - .35, .096, p.copper, 'tile', 'dressed'),
      craft(x, y + .32, .01, .17, .51, 1.07, p.brass, 'tile', 'dressed'),
      craft(x, y + .78, .01, .22, .086, 1.26, p.teak, 'timber', 'dressed'));
    for (let k = 0; k < 3; k++) {
      const z = (k - 1) * .39;
      boxes.push(craft(side * .42, y + .30, z, .58, .16 + (side > 0 ? k * .10 : 0), .34,
        shade(p.chalk, .86 + k * .087), 'stone', 'dressed'));
    }
  }
  return loomGroup('lift-moving-tray', at, localParts(at, boxes), y + .77);
}

function freightLatch(state: LoomState) {
  const at = layout.stations.lift, ready = state.phase === 'batch' && state.lift >= loomLiftNotch;
  const color = state.latch ? p.mint : ready ? p.amber : p.rust;
  const boxes: CubeArt[] = [craft(.91, 0, .99, .47, .19, .54, p.umber, 'stone', 'dressed'),
    craft(.91, .19, .99, .28, 1.09, .28, p.timber, 'timber', 'dressed'),
    craft(.91, 1.24, .99, .47, .19, .43, p.ink, 'tile', 'dressed'),
    beam({ x: .91, y: 1.43, z: .99 }, { x: .91, y: state.latch ? 1.51 : 1.94, z: state.latch ? 1.30 : 1.10 },
      .13, .14, color, ready || state.latch ? 'lamp' : 'tile'),
    craft(0, 1.34, 1.23, 1.47, .25, .12, p.timber, 'timber', 'dressed')];
  const held = state.latch ? 1 : Math.max(0, Math.min(1, (state.holdUntil - state.tick) / loomLiftHold));
  for (let i = 0; i < 8; i++) {
    const active = i / 8 < held;
    boxes.push(craft((i - 3.5) * .161, 1.41, 1.313, .11, .103, .046,
      active ? color : p.ink, active ? 'lamp' : 'tile', 'dressed'));
  }
  if (state.latch) for (const side of [-1, 1]) {
    boxes.push(craft(side * 1.03, loomLiftTop + .17, .51, .30, .12, .46, p.mint, 'lamp', 'dressed'),
      craft(side * 1.03, loomLiftTop + .25, .63, .28, .20, .21, p.celadon, 'tile', 'dressed'));
  }
  return loomGroup('freight-latch-and-timer', at, localParts(at, boxes), 1.53);
}

function diffuser(state: LoomState, reduced: boolean): PropGroup[] {
  const at = layout.receivers.diffuser, active = state.diffuserUntil > state.tick || state.lit.includes('diffuser');
  const opening = active ? .75 : .12, spin = reduced || !active ? 0 : state.tick * .025;
  const boxes = [craft(0, 0, 0, .84, .14, .81, p.umber, 'stone', 'dressed'),
    craft(0, .12, 0, .29, 1.29, .33, p.teak, 'timber', 'dressed'),
    craft(0, 1.38, 0, .71, .22, .68, p.celadon, 'tile', 'dressed'),
    craft(0, 1.60, 0, .36, .31, .37, active ? p.white : p.cream, active ? 'lamp' : 'tile', 'outcrop')];
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + spin, dx = Math.sin(angle), dz = Math.cos(angle);
    boxes.push(beam({ x: dx * .26, y: 1.69, z: dz * .26 }, { x: dx * .78, y: 1.69 + opening, z: dz * .78 },
      .196, .064, active ? (i % 2 ? p.sky : p.amber) : p.copper, active ? 'lamp' : 'tile'));
  }
  return [loomGroup('diffuser-bloom', at, localParts(at, boxes), 1.61), ...(active ? [loomGroup('diffuser-spokes', at,
    [0, 1, 2, 3].flatMap(i => chevron({ x: at.x + Math.sin(i * Math.PI / 2) * 1.06,
      z: at.z + Math.cos(i * Math.PI / 2) * 1.06 }, i * Math.PI / 2, floor, p.sky, .67)), 0, true)] : [])];
}

export function machineMotion(state: LoomState, reduced: boolean) {
  const outputs = [pressArt(state, 'amber', reduced), pressArt(state, 'blue', reduced), liftMotion(state),
    freightLatch(state), ...diffuser(state, reduced)];
  const at = { x: layout.stations.inspect.x + .93, z: layout.stations.inspect.z + .38 };
  if (state.phase === 'inspect' || state.phase === 'clear') {
    outputs.push(loomGroup('inspection-sample', at, [
      ...sampleTile(at, 1.22, state.marks.amber, state.marks.blue, 1.31, -.49),
      ...pottery(at.x + .11, 1.14, at.z - .49, .42, state.grade === 'paired' ? p.celadon : p.honey),
    ], 1.3));
  }
  return outputs;
}
