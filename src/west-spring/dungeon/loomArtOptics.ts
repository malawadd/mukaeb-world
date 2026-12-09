import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam, beamAt, chevron } from './orchardArtKit';
import { diamond, floor, localParts, loomColors as p, loomGroup } from './loomArtKit';
import { loomChargeLimit, loomDistance, loomLayout as layout, loomOpticalY, type LoomBeam, type LoomStop } from './loomLayout';
import type { LoomMirror, LoomState } from './loomState';

const sinkColors = { amber: p.honey, blue: p.sky, lift: p.mint, diffuser: p.rose } as const;
const sinks = Object.entries(layout.receivers) as [LoomStop, Point][];

function branchColor(path: LoomBeam, paths: readonly LoomBeam[], visited = new Set<LoomBeam>()): number {
  if (visited.has(path)) return p.amber;
  const sink = sinks.find(([, point]) => loomDistance(path.to, point) < .03);
  if (sink) return sinkColors[sink[0]];
  const next = paths.filter(candidate => loomDistance(candidate.from, path.to) < .03);
  if (next.length !== 1) return p.amber;
  visited.add(path);
  return branchColor(next[0], paths, visited);
}

export function opticalPaths(state: LoomState, reduced: boolean): PropGroup[] {
  return state.beams.flatMap((path, index) => {
    const { from, to, mode } = path, tint = branchColor(path, state.beams);
    const a = { ...from, y: loomOpticalY }, b = { ...to, y: loomOpticalY };
    const wide = mode === 'wide', span = loomDistance(from, to), yaw = Math.atan2(to.x - from.x, to.z - from.z);
    const main = [
      beam(a, b, wide ? .093 : .053, wide ? .080 : .049, shade(tint, 1.37), 'lamp'),
      { ...beam(a, b, wide ? .26 : .111, wide ? .17 : .086, tint, 'lamp'), alpha: wide ? .29 : .35 },
      { ...beam(a, b, wide ? .51 : .25, wide ? .33 : .13, tint, 'lamp'), alpha: .119 },
    ];
    const receiver = sinks.find(([, point]) => loomDistance(to, point) < .03);
    const mirror = state.mirrors.find(part => loomDistance(to, part) < .04 && !part.owner);
    if (!mirror?.fouled && (receiver || mirror)) {
      for (const side of [-1, 1]) main.push(craft(to.x, loomOpticalY - .073, to.z, .28, .14, .19,
        shade(tint, 1.5), 'lamp', 'outcrop', yaw + side * .67));
    }
    const trace: CubeArt[] = [];
    for (let i = 0; i < Math.min(12, Math.ceil(span / 1.8)); i++) {
      const count = Math.min(12, Math.ceil(span / 1.8));
      const fraction = (i + (reduced ? .51 : (state.tick * .009) % 1)) / count;
      const at = { x: from.x + (to.x - from.x) * fraction, z: from.z + (to.z - from.z) * fraction };
      trace.push(...chevron(at, yaw, floor, tint, wide ? .37 : .24).map(part => ({ ...part, alpha: .38 })));
    }
    trace.push({ ...beamAt(from, to, floor, wide ? .41 : .185, tint, 'tile', .047), alpha: .18 });
    return [loomGroup(`live-ray-${index}`, { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }, main, loomOpticalY),
      loomGroup(`ray-trace-${index}`, from, trace, 0, true)];
  });
}

export function mirrorArt(mirror: LoomMirror, state: LoomState) {
  const { x, y, z, angle, id, fouled, owner } = mirror;
  const metal = id === 'left' ? p.copper : p.cobalt, light = fouled ? 0x9a8784 : p.lens;
  const work = state.screen && !owner && Math.abs(x) < .4 && Math.abs(z) < 5.4;
  const shape: CubeArt[] = [craft(0, -.508, 0, 1.45, 1.05, .19, metal, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    shape.push(craft(0, -.418, side * .103, 1.23, .88, .061, light, fouled ? 'stone' : 'salt', 'dressed'),
      craft(.30, -.33, side * .146, .12, .65, .033, fouled ? p.rose : p.cream,
        fouled ? 'tile' : 'lamp', 'dressed', 0),
      craft(.68 * side, -.08, .10, .12, .24, .18, p.ink, 'timber', 'dressed'));
    if (fouled) for (let i = 0; i < 4; i++) {
      shape.push({ ...craft((i - 1.5) * .21, -.23 + (i % 2) * .15, side * .152, .18 + i * .032, .089,
        .046, shade(p.rust, .79 + i * .11), 'tile', 'outcrop'), riseX: .08 + i * .022 });
    }
  }
  if (!owner) {
    shape.push(craft(0, -y, 0, .67, .173, .70, p.timber, 'timber', 'dressed'),
      craft(0, -y + .156, 0, .23, Math.max(.18, y - .65), .26, metal, 'tile', 'dressed'),
      craft(0, -.72, 0, .65, .23, .42, p.timber, 'timber', 'dressed'));
  }
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw: angle }, shape);
  return [loomGroup(`mirror-${id}`, mirror, boxes, y), ...(owner ? [] :
    [loomGroup(`mirror-tell-${id}`, mirror, [...diamond(mirror, fouled ? p.rust : work ? p.mint : metal, .85),
      ...chevron(mirror, angle, floor, fouled ? p.rust : p.cream, .63)], 0, true)])];
}

export function tuningArtifacts(state: LoomState) {
  const groups: PropGroup[] = [];
  const s = layout.stations, shutter = state.shutter;
  const lever = shutter === 'closed' ? -.56 : shutter === 'wide' ? .62 : .08;
  const blade = shutter === 'closed' ? .88 : shutter === 'wide' ? .17 : .52;
  const emitter = layout.emitter, lensY = loomOpticalY;
  groups.push(loomGroup('shutter-motion', s.shutter, [
    beam({ ...s.shutter, y: 1.31 }, { x: s.shutter.x + lever, y: 1.75, z: s.shutter.z - .11 }, .12, .13,
      shutter === 'closed' ? p.rust : shutter === 'wide' ? p.sky : p.honey, 'tile'),
    craft(emitter.x + .75, lensY - .45, emitter.z, .14, blade, .91, p.copper, 'tile', 'dressed'),
    craft(emitter.x + .804, lensY - .34, emitter.z, .035, .68, shutter === 'wide' ? .75 : .23,
      shutter === 'closed' ? p.ink : p.white, shutter === 'closed' ? 'tile' : 'lamp', 'dressed'),
  ], 1.75));
  if (state.screen) {
    const at = { x: 0, z: -2.5 };
    const boxes = [craft(0, 3.42, -2.50, 2.42, .17, 6.8, p.celadon, 'cloth', 'dressed'),
      craft(0, 3.61, -2.51, 2.43, .091, .23, p.mint, 'cloth', 'dressed')];
    for (const side of [-1, 1]) {
      const x = side * 1.28;
      boxes.push(craft(x, 3.36, -2.50, .15, .22, 6.95, p.timber, 'timber', 'dressed'),
        craft(x, 0, -2.69, .145, 3.42, .20, p.timber, 'timber', 'dressed'));
      for (let i = 0; i < 5; i++) boxes.push(craft(x, 3.30, -5.6 + i * 1.50, .23, .41, .49, p.mint, 'cloth', 'dressed'));
    }
    groups.push(loomGroup('crew-canopy-screen', at, boxes, 3.32));
  }
  if (state.prism) {
    const at = layout.prism;
    groups.push(loomGroup('market-split-prism', at, [
      craft(at.x, 0, at.z, .61, 2.04, .60, p.teak, 'timber', 'dressed'),
      { ...craft(at.x, 2.02, at.z, .82, .69, .74, p.sky, 'lamp', 'outcrop', Math.PI / 4), riseZ: .29 },
      { ...craft(at.x, 2.34, at.z, .55, .44, .55, p.cream, 'salt', 'outcrop', -Math.PI / 4), riseX: -.38 },
    ], 1.9));
  }
  if (state.spare) {
    const at = { x: s.reset.x - .97, z: s.reset.z + .04 };
    groups.push(loomGroup('portable-clean-face', at, localParts(at, [
      { ...craft(0, .71, 0, .75, .17, .53, p.lens, 'salt', 'dressed'), riseZ: .13 },
    ], .37), .77));
  }
  return groups;
}

export function receiverArt(state: LoomState, target: LoomStop) {
  const at = layout.receivers[target], tint = sinkColors[target];
  const hit = state.lit.includes(target), mark = target === 'amber' || target === 'blue' ? state.marks[target] : false;
  const amount = state.charge[target] / loomChargeLimit;
  const side = target === 'amber' ? -1 : 1, face = target === 'amber' ? -Math.PI / 2 : 0;
  const led = hit ? shade(tint, 1.41) : mark ? tint : shade(tint, .71);
  const boxes = [craft(0, loomOpticalY - .17, .73, .51, .34, .082, led, hit ? 'lamp' : 'tile', 'outcrop')];
  for (let i = 0; i < 4; i++) {
    const active = i / 4 < amount || mark;
    boxes.push(craft((i - 1.5) * .17, loomOpticalY - .55, .75, .106, .135, .064,
      active ? led : p.ink, active ? 'lamp' : 'tile', 'dressed'));
  }
  if (mark) boxes.push(craft(.67 * side, loomOpticalY - .063, .60, .25, .35, .12, tint, 'lamp', 'dressed'));
  return loomGroup(`receiver-live-${target}`, at, localParts(at, boxes, face), loomOpticalY);
}
