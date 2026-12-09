import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { archedOpening, piece, pier, pigment, solid, type Architecture, type GroundHeight, type MasonrySolid, type PropGroup } from './masonry';

const edge = -16.65;
const back = -21.6;
const mid = (edge + back) / 2;
const bayWidth = 4.27;
const columns = Array.from({ length: 6 }, (_, index) => -8.35 + bayWidth * index);

function glazedNiche(z: number, y: number, index: number): CubeArt[] {
  const x = back + .367;
  return [piece(x, y + .88, z, .042, 1.53, 1.41, 0x654f3b, 'brick', 'dressed'),
    piece(x + .018, y + .97, z, .055, 1.26, 1.13, index % 2 ? pigment.glaze : pigment.dark, 'tile'),
    piece(x + .16, y + .81, z, .38, .165, 1.70, pigment.pale, 'stone', 'dressed'),
    piece(x + .14, y + 2.36, z, .33, .16, 1.71, pigment.cap, 'stone', 'dressed'),
    ...[-.39, -.13, .13, .39].map((step) => piece(x + .067, y + .96, z + step, .14, 1.41, .07, pigment.plank, 'timber'))];
}

function bench(z: number, y: number): CubeArt[] {
  const x = back + .81;
  return [piece(x, y + .03, z, .71, .28, 1.91, pigment.ash, 'brick', 'dressed'),
    piece(x, y + .275, z, .86, .16, 2.09, pigment.cap, 'stone', 'dressed'),
    piece(x, y + .429, z + .12, .56, .047, 1.41, 0x527165, 'cloth', 'dressed')];
}

function roof(z: number, y: number, index: number): Architecture {
  const roofDepth = bayWidth + .04;
  const slab = piece(mid, y, z, edge - back + .45, .33, roofDepth, pigment.body, 'brick');
  const boxes: CubeArt[] = [slab,
    piece(mid, y + .27, z, edge - back + .73, .14, roofDepth + .025, pigment.pale, 'stone', 'dressed'),
    piece(edge - .13, y + .365, z, .61, .14, roofDepth + .039, pigment.cap, 'stone'),
    piece(edge - .17, y + .125, z, .35, .09, roofDepth + .029, pigment.glaze, 'tile'),
    piece(edge + 1.20, y - .46, z, .19, .18, roofDepth + .11, pigment.plank, 'timber'),
    piece(edge - .22, y - .34, z, .34, .25, roofDepth + .055, pigment.plank, 'timber')];
  for (let stripe = 0; stripe < 7; stripe++) {
    const dz = (stripe - 3) * roofDepth / 7, width = roofDepth / 7;
    const tint = stripe === 1 || stripe === 5 ? 0x82a46c : stripe % 2 ? 0x306858 : 0x477f69;
    boxes.push({ ...piece(edge + .48, y - .24, z + dz, 1.62, .078, width + .008, tint, 'cloth'), riseX: -.32 },
      piece(edge + 1.31, y - .49, z + dz, .075, .17, width + .006, tint, 'cloth'),
      piece(edge + 1.355, y - .492, z + dz, .027, .049, width + .012, pigment.cap, 'cloth'));
  }
  const id = `gallery-roof-${index}`;
  return { art: [{ id: `spring-${id}`, x: mid + .35, y, z, boxes,
    cutaway: { width: edge - back + 1.65, depth: roofDepth, bottom: y } }], solids: [solid(id, slab, 'roof')] };
}

function pave(z: number, ground: GroundHeight, index: number): PropGroup {
  const boxes: CubeArt[] = [];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const x = mid + (col - 1.5) * 1.16, pz = z + (row - 1.5) * bayWidth / 4;
    const trim = col === 0 || col === 3;
    const tone = .88 + Math.floor(hash(row + index * 4, col, 15) * 8) * .02;
    boxes.push(piece(x, ground(x, pz) + .018, pz, 1.135, .042, bayWidth / 4 - .027,
      shade(trim ? 0xd0a375 : 0xb68d63, tone), 'stone', 'dressed'));
  }
  return { id: `spring-gallery-paving-${index}`, x: mid, y: ground(mid, z), z, boxes };
}

function wall(z: number, roofBase: number, ground: GroundHeight, index: number): Architecture {
  const floor = Math.min(ground(back, z), ground(back, z - bayWidth / 2), ground(back, z + bayWidth / 2));
  const y = floor - .14;
  const body = piece(back, y, z, .69, roofBase - y, bayWidth + .018, 0xd0a270, 'brick');
  const foreground = [piece(back, y + .20, z, .86, .24, bayWidth + .027, pigment.ash, 'stone'),
    piece(back, roofBase - .39, z, .81, .16, bayWidth + .02, pigment.pale, 'stone'), ...glazedNiche(z, floor, index)];
  if (index % 2 === 1) foreground.push(...bench(z, floor));
  const id = `gallery-wall-${index}`;
  return { art: [{ id: `spring-${id}`, x: back, y, z, boxes: [body, ...foreground] }], solids: [solid(id, body, 'building')] };
}

export function westGallery(ground: GroundHeight): Architecture {
  const stoneCrest = Math.max(...columns.map((z) => ground(edge, z))) + 5.24;
  const art: PropGroup[] = [], solids: MasonrySolid[] = [];
  const add = (group: Architecture) => { art.push(...group.art); solids.push(...group.solids); };
  for (const [index, z] of columns.entries()) {
    add(pier(`gallery-pier-${index}`, edge, z, ground, stoneCrest, .89, .73));
    if (index === 0) continue;
    const at = z - bayWidth / 2, roofBase = stoneCrest - .02;
    add(archedOpening({ id: `gallery-${index}`, x: edge, axis: 'z', z: at, width: bayWidth - .61, depth: .77,
      spring: stoneCrest - 2.01, rise: 1.3, top: stoneCrest, stones: 11 }));
    add(wall(at, roofBase, ground, index));
    add(roof(at, roofBase, index));
    art.push(pave(at, ground, index));
  }
  return { art, solids };
}
