import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { beam, inlay } from './orchardArtKit';
import { glassDiamond, mothglassGroup, mothglassPalette as p, mothglassPlaced } from './mothglassArtKit';
import { mothglassBed } from './mothglassLayout';
import type { MothglassMoth, MothglassState } from './mothglassState';

type WingSlice = readonly [span: number, leading: number, trailing: number];
const forewing: readonly WingSlice[] = [
  [.16, .58, -.28], [.53, .87, -.34], [.92, 1.04, -.30], [1.33, 1.12, -.18],
  [1.72, 1.05, -.02], [2.03, .91, .20], [2.27, .74, .39], [2.40, .59, .55],
];
const hindwing: readonly WingSlice[] = [
  [.14, -.22, -.90], [.47, -.14, -1.13], [.85, -.11, -1.24], [1.19, -.11, -1.14],
  [1.46, -.14, -.95], [1.65, -.14, -.68], [1.76, -.20, -.38],
];

function wing(left: boolean, shape: readonly WingSlice[], fold: number, bank: number, glazed: boolean, closed: boolean) {
  const side = left ? -1 : 1;
  const dx = Math.cos(fold), dy = Math.sin(fold) * (closed ? .82 : .68);
  const material = glazed ? 'salt' : 'cloth';
  const tint = closed ? p.slate : glazed ? p.ice : p.mauve;
  const glass = glazed ? [p.ice, p.sky, p.pearl, p.glaze] : [p.mauve, p.pearl, p.rose, p.ice];
  const wingPoint = (span: number, chord: number, raised = 0) => ({
    x: side * (.12 + span * dx), y: .13 + span * dy + bank * span * side + raised,
    z: chord - (closed ? span * .24 : 0),
  });
  const slabs: CubeArt[] = [];
  for (let i = 0; i < shape.length - 1; i++) {
    const [start, nose, tail] = shape[i], [end, nextNose, nextTail] = shape[i + 1];
    const strip = end - start, middle = (start + end) * .5;
    const leading = (nose + nextNose) * .5, trailing = (tail + nextTail) * .5;
    const at = wingPoint(middle, (leading + trailing) * .5);
    const width = Math.max(.073, strip * dx + .045), length = Math.max(.10, leading - trailing);
    slabs.push({ ...craft(at.x, at.y, at.z, width, .069, length, shade(glass[i % glass.length], closed ? .70 : 1),
      material, 'dressed'), riseX: strip * (dy * side + bank), alpha: glazed ? .92 : .97 });
    slabs.push(beam(wingPoint(start, nose, .061), wingPoint(end, nextNose, .061), .062, .044, tint, 'tile'),
      beam(wingPoint(start, tail, .055), wingPoint(end, nextTail, .055), .056, .045, shade(tint, .89), 'tile'));
  }
  for (const i of [2, 4, shape.length - 2]) {
    const [length, lead, trail] = shape[i];
    const from = wingPoint(.20, glazed ? .24 : -.34, .087);
    const to = wingPoint(length, lead * .43 + trail * .57, .092);
    slabs.push(beam(from, to, .025, .028, closed ? p.blue : p.pearl, 'tile'));
  }
  const [spotSpan, spotLead, spotTrail] = shape[glazed ? 5 : 4];
  const spot = wingPoint(spotSpan, spotLead * .45 + spotTrail * .55, .095);
  slabs.push(craft(spot.x, spot.y, spot.z, .251 * dx + .077, .046, .28, closed ? p.ink : p.storm, 'salt',
    'outcrop', side * .22), craft(spot.x, spot.y + .044, spot.z, .099 * dx + .039, .055, .131,
    closed ? p.blue : p.sky, closed ? 'tile' : 'lamp', 'outcrop', side * .22));
  return slabs;
}

function body(mode: MothglassMoth['mode'], tick: number, reduced: boolean) {
  const feeding = mode === 'feeding', closed = mode === 'folded', moving = mode === 'follow';
  const tremble = reduced ? 0 : Math.sin(tick * .137);
  const dip = feeding ? -.17 + tremble * .044 : closed ? -.11 : .045;
  const fur = closed ? 0xa6adaf : p.pearl, eye = closed ? p.storm : p.ice;
  const sections: CubeArt[] = [craft(0, -.15, .08, .482, .393, .98, p.ink, 'cloth', 'outcrop'),
    craft(0, -.042, -.02, .528, .275, .74, fur, 'cloth', 'outcrop')];
  for (let i = 0; i < 5; i++) {
    const w = .43 - i * .050;
    sections.push(craft(0, -.164 - i * .019, -.24 - i * .207, w, .290 - i * .035, .28,
      i % 2 ? p.slate : p.blue, 'cloth', 'outcrop'), craft(0, .080 - i * .047, -.26 - i * .199, w * .74,
      .085, .219, shade(fur, .96 - i * .033), 'salt', 'outcrop'));
  }
  sections.push(craft(0, dip - .077, .58, .404, .298, .37, p.slate, 'cloth', 'outcrop'),
    craft(0, dip + .108, .57, .306, .16, .36, fur, 'cloth', 'outcrop'));
  for (const side of [-1, 1]) {
    const jaw = { x: side * .128, y: dip + .132, z: .69 };
    const curl = { x: side * .27, y: dip + .36, z: .93 }, tip = { x: side * (closed ? .29 : .49), y: dip + .48, z: 1.04 };
    sections.push(craft(side * .152, dip + .052, .733, .134, .154, .123, eye, closed ? 'tile' : 'lamp', 'outcrop'),
      beam(jaw, curl, .045, .041, p.slate, 'cloth'), beam(curl, tip, .036, .037, fur, 'cloth'));
    for (let i = 0; i < 3; i++) {
      const fork = { x: curl.x + (tip.x - curl.x) * i / 3, y: curl.y + .032 * i, z: curl.z + .038 * i };
      sections.push(beam(fork, { x: fork.x + side * .104, y: fork.y + .088, z: fork.z - .018 }, .023, .026, fur, 'cloth'));
      const z = .22 - i * .255;
      sections.push(beam({ x: side * .157, y: -.073, z },
        { x: side * (feeding ? .38 : .28), y: -.32 - (feeding ? .064 : 0), z: z + (moving ? -.14 : .10) }, .042, .043, p.ink, 'cloth'));
    }
  }
  return sections;
}

export function mothglassMothArt(state: MothglassState, reduced: boolean) {
  const { moth, tick } = state;
  const closed = moth.mode === 'folded', feeding = moth.mode === 'feeding', moving = moth.mode === 'follow';
  const flutter = reduced ? 0 : Math.sin(tick * (moving ? .53 : .34));
  const turn = reduced ? 0 : Math.sin(tick * .142);
  const fold = closed ? 1.28 + flutter * .033 : feeding ? .25 + flutter * .14 : moving ? .36 + flutter * .58 : .61 + flutter * .29;
  const anchor = { ...moth, y: moth.y + (closed ? -.13 : feeding ? .035 : .088 * turn) };
  const trace = body(moth.mode, tick, reduced);
  for (const left of [true, false]) {
    trace.push(...wing(left, forewing, fold, moving ? turn * .095 : .014, true, closed),
      ...wing(left, hindwing, fold + .08, moving ? turn * .062 : .014, false, closed));
  }
  const groups = [mothglassGroup('glass-moth-puppet', moth, mothglassPlaced(anchor, trace, moth.yaw), anchor.y + .30)];
  const bed = mothglassBed(moth.target);
  if (bed) {
    const tint = feeding ? p.minted : p.ice;
    const radius = feeding ? 1.63 : 1.73 + turn * .08;
    groups.push(mothglassGroup('moth-current-bed', bed, [...inlay(bed, () => .041, tint, radius, 14),
      glassDiamond({ x: bed.x, z: bed.z + 1.61 }, .055, .31, tint)], .06, true));
  }
  return groups;
}
