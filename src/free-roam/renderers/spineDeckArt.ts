import { SPINE_SURFACES, type Surface } from '../sim/spineSurfaces';
import { groundHeight } from '../sim/terrain';
import type { CubeArt } from './cubeArt';
import { colors as c, craft, type PropGroup } from './storybookKit';

const walkway = (id: string) => id.includes('bridge') || id.includes('ramp');

function decking(surface: Surface): PropGroup {
  const { id, x, z, y, w, d, thickness, axis, toY = y } = surface;
  const delta = toY - y, center = (y + toY) * .5;
  const plane = { riseX: axis === 'x' ? delta : 0, riseZ: axis === 'z' ? delta : 0 };
  const roof = id.startsWith('court-roof');
  const stone = id.startsWith('canyon') || id.includes('roost');
  const beam = stone ? c.sandstone : c.wood;
  const boxes: CubeArt[] = [
    { ...craft(x, center - thickness, z, w, thickness, d, beam, stone ? 'stone' : 'timber'), ...plane },
    { ...craft(x, center - .035, z, w, .035, d, roof ? c.glaze : stone ? c.pale : c.terra, roof ? 'tile' : 'brick'), ...plane },
  ];
  if (!axis) {
    for (const side of [-1, 1]) {
      boxes.push(craft(x, y - thickness * .70, z + side * (d / 2 - .04), w, .15, .14, roof ? c.deepGlaze : c.grout, 'tile'));
    }
    if (!walkway(id)) {
      const mark = id.includes('ridge') || id.includes('roost') ? c.linen : c.pale;
      for (const side of [-1, 1]) {
        boxes.push(craft(x + side * 1.43, y + .012, z, .11, .018, 2.95, mark, 'tile'));
        boxes.push(craft(x, y + .012, z + side * 1.43, 2.95, .018, .11, mark, 'tile'));
        boxes.push(craft(x + side * .37, y + .014, z + .1, .10, .018, 1.34, mark, 'tile'));
      }
      boxes.push(craft(x, y + .014, z + .1, .75, .018, .10, mark, 'tile'));
    }
    if (id.includes('roost') || id === 'ridge-lookout') {
      for (const side of [-1, 1]) {
        boxes.push(craft(x, y + .005, z + side * (d * .43), w * .88, .018, .29, c.glaze, 'tile'),
          craft(x + side * (w * .43), y + .006, z, .29, .018, d * .82, c.glaze, 'tile'));
      }
    }
  }
  const cutaway = !axis && (roof || id.includes('bridge') || id === 'east-hoist')
    ? { width: w, depth: d, bottom: y - thickness } : undefined;
  return { id: `deck-${id}`, x, y: center, z, boxes, cutaway };
}

function footings(surface: Surface): PropGroup[] {
  const { id, x, z, y, w, d, thickness, axis } = surface;
  if (axis || id === 'court-roof-bridge') return [];
  const pieces: CubeArt[] = [];
  const bridge = id === 'canyon-skybridge';
  const dx = w / 2 - (bridge ? .66 : .54), dz = d / 2 - .42;
  for (const side of [-1, 1]) for (const back of [-1, 1]) {
    const px = x + side * dx, pz = z + back * dz;
    const start = groundHeight(px, pz) - .18, top = y - thickness;
    const height = top - start;
    if (height < .24) continue;
    const size = bridge ? .54 : .31;
    pieces.push(craft(px, start, pz, size * 1.7, Math.min(.63, height), size * 1.7, c.grout, 'stone', 'dressed'));
    pieces.push(craft(px, start + .07, pz, size, height - .07, size, bridge ? c.sandstone : c.oldTimber, bridge ? 'stone' : 'timber'));
    pieces.push(craft(px, top - .22, pz, size * 1.92, .22, size * 1.82, c.terra, 'brick', 'dressed'));
  }
  return pieces.length ? [{ id: `footings-${id}`, x, y: groundHeight(x, z), z, boxes: pieces }] : [];
}

export const spineDeckArt: readonly PropGroup[] = SPINE_SURFACES.flatMap((surface) => [decking(surface), ...footings(surface)]);
