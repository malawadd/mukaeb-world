import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { arrow, fitted, gorgeColors as p, gorgeGroup, stoneFins } from './gorgeArtKit';
import { gorgeLayout } from './gorgeLayout';
import type { GorgeSkimmer, GorgeState } from './gorgeState';

const wingTea = 0xe4bd83, duskWing = 0xb6876e, copperTail = 0xb56842, shoulder = 0x77503e;

function lobe(side: number, fore: boolean, flare: number, tuck: number, stretch: number, tell: boolean) {
  const boxes: CubeArt[] = [], baseZ = fore ? .49 : -.54;
  const width = (fore ? 2.59 : 1.93) * stretch;
  const base = { x: side * .38, y: fore ? .17 : .06, z: baseZ };
  for (let i = 0; i < 4; i++) {
    const arc = i / 3, w = width * (.62 + .43 * Math.sin((arc + .20) * Math.PI));
    const section = { x: side * (.90 + w * .29), y: flare * .39 + .14,
      z: baseZ + (fore ? .24 : -.24) - arc * .46 };
    const tip = { x: side * w, y: flare * (1 - arc * .12) - .23 + (fore ? .19 : -.15),
      z: baseZ + (fore ? .44 : -.47) - arc * .98 - tuck * w * .42 };
    const color = shade(fore ? wingTea : duskWing, .86 + i * .068);
    boxes.push({ ...beam(base, section, .42 - arc * .08, .107, color, 'cloth'), shape: 'dressed', riseX: side * .23 },
      { ...beam(section, tip, .38 - arc * .081, .091, color, 'cloth'), shape: 'dressed', riseX: side * .28 },
      beam({ ...base, y: base.y + .081 }, { ...tip, y: tip.y + .052 }, .059, .056,
        tell && i % 2 === 0 ? p.amber : p.reed, tell && i % 2 === 0 ? 'lamp' : 'timber'));
    if (i % 2 === 0) boxes.push(craft(tip.x - side * .18, tip.y, tip.z, .42, .093, .16,
      tell ? p.amber : p.saffron, tell ? 'lamp' : 'tile', 'outcrop', arc));
  }
  return boxes;
}

function creature(skimmer: GorgeSkimmer, tick: number, reduced: boolean) {
  const tell = skimmer.mode === 'tell', glide = skimmer.mode === 'glide';
  const arch = reduced ? 0 : Math.sin(tick * (glide ? .097 : .187));
  const stretch = tell ? 1.31 : glide ? 1.10 : .67;
  const flare = tell ? .77 + arch * .21 : glide ? .17 + arch * .25 : .53 + arch * .057;
  const tuck = tell ? -.29 : glide ? .25 : .92;
  const boxes = [craft(0, -.03, 0, .83, .69, 1.27, shoulder, 'tile', 'outcrop'),
    craft(0, .22, -.21, .66, .55, 1.08, 0x997052, 'tile', 'outcrop'),
    craft(0, .24, .67, .60, .55, .64, p.reed, 'tile', 'outcrop'),
    craft(0, .26, 1.00, .39, .24, .39, copperTail, 'tile', 'outcrop'),
    craft(0, -.16, -.26, .52, .33, .94, p.shadow, 'tile', 'outcrop')];
  for (const sign of [-1, 1]) {
    boxes.push(...lobe(sign, true, flare * (glide ? 1.13 + sign * arch * .24 : 1), tuck, stretch, tell),
      ...lobe(sign, false, flare * .55, tuck, stretch, tell),
      craft(sign * .184, .425, .942, .159, .142, .074, tell ? p.amber : p.night, tell ? 'lamp' : 'tile', 'dressed'));
    for (const [index, leg] of [-.31, .43].entries()) {
      const curl = (glide ? .30 : .53) + (!reduced && tell ? Math.sin(tick * .21 + index + sign) * .15 : 0);
      const at = { x: sign * curl, y: glide ? -.07 : -.39, z: leg - (glide ? .32 : .10) };
      boxes.push(beam({ x: sign * .24, y: .08, z: leg }, at, .105, .10, p.timber, 'timber'),
        beam(at, { x: at.x + sign * .15, y: at.y - .043, z: at.z + .25 }, .082, .069, p.brass, 'tile'));
    }
  }
  const tail = { x: .52 * skimmer.side, y: .23 + arch * .20, z: -1.68 };
  const tip = { x: .72 * skimmer.side, y: .56 + arch * .20, z: -2.61 };
  boxes.push(beam({ x: 0, y: .20, z: -.66 }, tail, .42, .13, copperTail, 'tile'),
    beam(tail, tip, .308, .161, copperTail, 'tile'),
    { ...craft(tip.x, tip.y - .09, tip.z, .36, .17, .44, p.brass, 'tile', 'outcrop', .61 * skimmer.side), riseZ: .14 });
  if (tell) {
    boxes.push(craft(0, .68, .55, .21, .37, .153, p.amber, 'lamp', 'outcrop'),
      craft(0, .91, .04, .17, .19, .17, p.linen, 'lamp', 'outcrop'));
  }
  return gorgeGroup('scree-skimmer', { ...skimmer, y: skimmer.y + .30 }, fitted(skimmer, boxes, skimmer.yaw));
}

function skimmerWake(state: GorgeState, reduced: boolean) {
  const { side, wake } = state.skimmer;
  if (!wake) return [];
  const { from, to, width } = wake, dx = to.x - from.x, dz = to.z - from.z;
  const heading = Math.atan2(dx, dz), boxes: CubeArt[] = [];
  const slide = reduced ? .5 : (state.tick * .031) % 1;
  const at = (t: number, sway: number): Position => ({ x: from.x + dx * t + Math.cos(heading) * sway * width,
    z: from.z + dz * t - Math.sin(heading) * sway * width, y: from.y + Math.sin(t * Math.PI) * .42 });
  for (const rib of [-1, 0, 1]) for (let i = 0; i < 3; i++) {
    const t = (i + slide * .42) / 3;
    const a = at(t, rib * .79 * (1 - t * .52));
    const b = at(Math.min(1, t + .26), rib * .65 * (1 - t * .52));
    boxes.push({ ...beam(a, b, rib ? .164 : .118, .079, rib ? p.amber : p.linen, 'lamp'), alpha: .40 + t * .39 });
  }
  for (let i = 0; i < 3; i++) boxes.push(...arrow(at(.22 + i * .23, 0), .84, p.saffron, side * Math.PI / 2, .132));
  return [gorgeGroup('scree-skimmer-lateral-wake', at(.48, 0), boxes)];
}

export const skimmerRoosts = [-1, 1].map(side => ({ x: side * Math.abs(gorgeLayout.skimmer.x),
  z: gorgeLayout.skimmer.z, y: gorgeLayout.skimmer.y - .43, halfWidth: 1.05, halfDepth: .98 }));

export function skimmerRests(): PropGroup[] {
  return skimmerRoosts.flatMap((point, index) => {
    const side = index ? 1 : -1, blocks: CubeArt[] = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, x = Math.sin(a) * 1.19, z = Math.cos(a) * .97;
      blocks.push(craft(x, -.52 - (i % 2) * .06, z, .59, .29 + (i % 2) * .11, .39,
        i % 3 ? p.reed : p.timber, 'timber', 'outcrop', a + Math.PI / 2));
    }
    blocks.push(beam({ x: side * .79, y: -3.18, z: -2.4 }, { x: 0, y: -.33, z: 0 }, .26, .22, p.timber),
      craft(0, -.59, 0, 2.13, .17, 1.75, p.sand, 'stone', 'dressed'),
      craft(side * .49, -.48, -.39, .48, .22, .52, p.jade, 'cloth', 'outcrop'));
    const base = { ...point, y: gorgeLayout.bounds.minY - .02 }, height = point.y - base.y - .52;
    const stone = stoneFins(base, 2.32, 2.16, height, 699 + index, side * .11);
    return [gorgeGroup(`skimmer-landing-nook-${side}`, point, fitted(point, blocks)),
      gorgeGroup(`skimmer-needle-${side}`, { ...point, y: base.y + height * .5 }, stone)];
  });
}

export function gorgeSkimmerArt(state: GorgeState, reduced: boolean) {
  return [creature(state.skimmer, state.tick, reduced), ...skimmerWake(state, reduced)];
}
