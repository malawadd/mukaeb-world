import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam, chevron, inlay } from './orchardArtKit';
import { glassDiamond, mothglassAt, mothglassGroup, mothglassPalette as p, mothglassPlaced } from './mothglassArtKit';
import { mothglassBeamColors as colors, mothglassFlowerY, mothglassPrismY, mothglassSourceY } from './mothglassArtStations';
import { mothglassLayout as at, type MothglassBed, type MothglassRoom } from './mothglassLayout';
import { mothglassBeamTarget, mothglassExposed, type MothglassState } from './mothglassState';

const flat = () => 0;

function glassPrism(state: MothglassState, room: MothglassRoom, active: boolean) {
  const position = at.prism[room], side = state.ports[room] === 'west' ? -1 : 1;
  const tone = colors[state.tones[room]], tint = active ? tone : shade(tone, .68);
  const turn = side * 2.28, center = mothglassAt(position, mothglassPrismY);
  const facets: CubeArt[] = [{ ...craft(0, -.32, 0, .71, .58, .68, p.ink, 'tile', 'outcrop', Math.PI * .25), riseX: -.22 },
    { ...craft(0, -.23, .04, .61, .52, .64, tint, active ? 'lamp' : 'salt', 'outcrop', Math.PI * .25), riseZ: -.23, alpha: .91 },
    { ...craft(.05, .14, -.023, .35, .24, .36, active ? p.ice : p.glaze, 'salt', 'outcrop', Math.PI * .25), riseX: -.24 }];
  facets.push(craft(.03, -.16, .355, .31, .24, .086, shade(tint, 1.24), active ? 'lamp' : 'tile', 'dressed'),
    craft(0, .215, -.035, .23, .13, .21, p.gold, 'tile', 'outcrop', Math.PI * .26));
  const guide = [...chevron(position, turn, flat, tint, 1.09), ...inlay(position, flat, shade(tint, .69), 1.01, 14)];
  const source = at.source[room], sourceGlass = [craft(source.x, mothglassSourceY - .254, source.z + .007,
    .65, .37, .49, tint, active ? 'lamp' : 'salt', 'dressed'),
  glassDiamond({ x: source.x, z: source.z + .86 }, .079, .26, tint)];
  return [mothglassGroup(`source-live-glass-${room}`, source, sourceGlass, mothglassSourceY),
    mothglassGroup(`prism-head-${room}`, position, mothglassPlaced(center, facets, turn), mothglassPrismY),
    mothglassGroup(`prism-floor-${room}`, position, guide, .05, true)];
}

function ray(a: Position, b: Position, tint: number, index: string): PropGroup {
  const inner = [beam(a, b, .067, .068, shade(tint, 1.32), 'lamp'),
    { ...beam(a, b, .219, .176, tint, 'lamp'), alpha: .35 },
    { ...beam(a, b, .37, .29, tint, 'lamp'), alpha: .13 }];
  return mothglassGroup(`light-ray-${index}`, { x: (a.x + b.x) * .5, z: (a.z + b.z) * .5 }, inner, (a.y + b.y) * .5);
}

function beamLeadingMarks(from: Point, bed: MothglassBed, tick: number, tint: number, reduced: boolean) {
  const dx = bed.x - from.x, dz = bed.z - from.z;
  const count = Math.min(7, Math.ceil(Math.hypot(dx, dz) / 1.7)), heading = Math.atan2(dx, dz);
  const drawn: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const fraction = (i + (reduced ? .47 : (tick * .007) % 1)) / count;
    drawn.push(...chevron({ x: from.x + fraction * dx, z: from.z + fraction * dz }, heading,
      () => .10, shade(tint, 1.07), .45).map(piece => ({ ...piece, alpha: .73 })));
  }
  return mothglassGroup('beam-path-arrowheads', bed, drawn, .10, true);
}

function bedReceiver(bed: MothglassBed, matches: boolean, completed: boolean, tick: number, reduced: boolean) {
  const tint = completed ? p.spring : matches ? colors[bed.tone] : p.rose;
  const halo = reduced ? .63 : .75 + Math.sin(tick * .09) * .24;
  const point = { x: bed.x, z: bed.z + 1.13 };
  const boxes = [craft(point.x, .45, point.z, .71, .25, .29, p.ink, 'tile', 'dressed'),
    { ...craft(point.x, .601, point.z, .44, .22, .35, shade(tint, 1.13), 'lamp', 'outcrop'), alpha: halo },
    craft(point.x, .693, point.z + .18, .29, .085, .042, tint, 'lamp', 'dressed')];
  if (!matches) boxes.push(craft(point.x, .77, point.z + .204, .049, .20, .041, p.amberPale, 'lamp', 'dressed'));
  return mothglassGroup(`bed-receiver-${bed.id}`, point, boxes, .63);
}

export function mothglassLighting(state: MothglassState, reduced: boolean) {
  const target = mothglassBeamTarget(state), room = target?.room;
  const prisms = [...glassPrism(state, 'nursery', room === 'nursery'), ...glassPrism(state, 'gallery', room === 'gallery')];
  if (!target) return prisms;
  const { tone, id } = target, current = state.tones[target.room], tint = colors[current];
  const source = mothglassAt(at.source[target.room], mothglassSourceY), prism = mothglassAt(at.prism[target.room], mothglassPrismY);
  const receiver = mothglassAt({ x: target.x, z: target.z + 1.13 }, mothglassFlowerY - .14);
  return [...prisms, ray(source, prism, tint, 'feed'), ray(prism, receiver, tint, 'plant'),
    beamLeadingMarks(prism, target, state.tick, tint, reduced), bedReceiver(target, current === tone, state.bloomed.includes(id), state.tick, reduced)];
}

export function mothglassShadeArt(state: MothglassState, reduced: boolean): PropGroup[] {
  if (state.phase !== 'gallery') return [];
  const shelter = state.shaded, bare = state.pulse !== 'still' && !shelter;
  const sign = shelter ? p.spring : state.pulse === 'gust' ? p.rose : p.amber;
  const { x, z } = at.plate, bank = mothglassExposed(state.supply) === 'west' ? -1 : 1;
  const plate = [...inlay(at.plate, () => .192, sign, .84, 12), glassDiamond(at.plate, .208, .34, sign)];
  const ward = [{ ...craft(at.ward.x - .28, .960, at.ward.z + .18, .36, .19, .22, sign, 'lamp', 'outcrop'),
    riseZ: -.12 }, craft(x, .212, z, .12, .079, .12, sign, 'lamp', 'dressed')];
  const fixed = [mothglassGroup('active-shade-plate', at.plate, plate, .20, true),
    mothglassGroup('ward-status-glass', at.ward, ward, .96)];
  const edge = { x: 6.4 * bank, z: -22.83 };
  const frame: CubeArt[] = [craft(edge.x, 2.41, edge.z, 4.36, .17, .17, p.bronze, 'timber', 'dressed')];
  for (const side of [-1, 1]) frame.push(craft(edge.x + side * 2.03, .03, edge.z, .14, 2.53, .16, p.bronze, 'timber', 'dressed'),
    glassDiamond({ x: edge.x + side * 2.06, z: edge.z + .24 }, 1.22, .19, sign));
  for (let i = 0; i < 5; i++) {
    const offset = (i - 2) * .76;
    frame.push({ ...craft(edge.x + offset, shelter ? .97 : 2.08, edge.z, .71, shelter ? 1.41 : .29, .104,
      shade(shelter ? p.glaze : p.mauve, .94 + i * .022), 'cloth', 'dressed'), alpha: .86 });
  }
  fixed.push(mothglassGroup('folding-wind-shutter', edge, frame, 1.88));
  if (!bare) return fixed;
  const rush = state.pulse === 'gust', drift = reduced ? 0 : state.tick * (rush ? .061 : .023);
  const flakes = Array.from({ length: rush ? 9 : 5 }, (_, i) => {
    const t = (i * .173 + drift) % 1;
    const start = { x: edge.x - 2.45 + t * 4.95, y: 1.09 + (i % 4) * .28, z: -19.3 - i % 4 * .69 };
    return { ...beam(start, { x: start.x + bank * (rush ? 1.23 : .46), y: start.y + .086, z: start.z + .412 },
      rush ? .09 : .053, .039, rush ? p.ice : p.amberPale, 'cloth'), alpha: .56 };
  });
  return [...fixed, mothglassGroup('exposed-bank-drift', edge, flakes, 1.49)];
}
