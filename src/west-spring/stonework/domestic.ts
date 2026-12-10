import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { archedOpening, course, piece, pigment, solid, type Architecture, type GroundHeight, type PropGroup } from './masonry';

type Axis = 'x' | 'z';
type Span = { x: number; z: number; axis: Axis; width: number; depth: number };
type Opening = { at: number; width: number; spring: number; rise: number; pointed?: boolean };
type Wall = Span & { id: string; floor: number; crest: number; openings?: readonly Opening[]; color?: number };

export function joinArchitecture(parts: readonly Architecture[]): Architecture {
  return { art: parts.flatMap(({ art }) => art), solids: parts.flatMap(({ solids }) => solids) };
}

export function dressedWall(wall: Wall): Architecture {
  const { id, x, z, axis, width, depth, floor, crest, openings = [], color = pigment.body } = wall;
  const boxes: CubeArt[] = [], bodies: CubeArt[] = [], openingsArt: Architecture[] = [];
  const addBlock = (left: number, right: number) => {
    const length = right - left;
    if (length < .025) return;
    const center = (left + right) / 2, height = crest - floor;
    const body = course(wall, floor, center, length, height, depth, color, 'brick');
    bodies.push(body);
    boxes.push(body, course(wall, floor + .12, center, length + .012, .27, depth + .10, pigment.ash, 'stone'),
      course(wall, floor + .40, center, length + .014, .075, depth + .067, pigment.pale, 'stone'));
  };
  let pointer = -width / 2;
  for (const [index, opening] of openings.entries()) {
    addBlock(pointer, opening.at - opening.width / 2);
    const center = { x: x + (axis === 'x' ? opening.at : 0), z: z + (axis === 'z' ? opening.at : 0) };
    const aperture = archedOpening({ ...opening, ...center, id: `${id}-opening-${index}`, axis, depth,
      top: crest, stones: 13 });
    openingsArt.push(aperture);
    pointer = opening.at + opening.width / 2;
  }
  addBlock(pointer, width / 2);
  boxes.push(course(wall, crest - .18, 0, width + .12, .15, depth + .14, pigment.pale, 'stone'),
    course(wall, crest - .035, 0, width + .22, .11, depth + .23, pigment.cap, 'stone'));
  return joinArchitecture([{ art: [{ id: `spring-${id}`, x, y: floor, z, boxes }],
    solids: bodies.map((body, index) => solid(`${id}-${index}`, body)) }, ...openingsArt]);
}

type Upper = { id: string; x: number; y: number; z: number; w: number; d: number; h?: number };

export function roofDeck({ id, x, y, z, w, d, h = .30 }: Upper): Architecture {
  const base = piece(x, y, z, w, h, d, 0xbd926a, 'brick');
  const boxes = [base, piece(x, y + h * .64, z, w + .42, h * .38, d + .37, pigment.cap, 'stone', 'dressed'),
    piece(x, y + h, z, w - .12, .095, d - .12, 0xbe9169, 'brick', 'dressed')];
  for (const side of [-1, 1]) {
    boxes.push(piece(x, y + h + .043, z + side * (d / 2 - .15), w, .34, .28, pigment.body, 'brick'),
      piece(x, y + h + .36, z + side * (d / 2 - .15), w + .11, .10, .345, pigment.cap, 'stone'),
      piece(x + side * (w / 2 - .15), y + h + .043, z, .28, .34, d - .58, pigment.body, 'brick'),
      piece(x + side * (w / 2 - .15), y + h + .36, z, .345, .10, d - .56, pigment.cap, 'stone'));
  }
  return { art: [{ id: `spring-${id}`, x, y, z, boxes, cutaway: { width: w + .42, depth: d + .37, bottom: y } }],
    solids: [solid(id, base, 'roof')] };
}

export function screen(x: number, y: number, z: number, width: number, height: number, axis: Axis, backdrop = true) {
  const span = { x, z, axis, width, depth: .148 };
  const boxes = backdrop ? [course(span, y, 0, width, height, .031, pigment.dark, 'timber')] : [];
  for (const side of [-1, 1]) {
    boxes.push(course(span, y, side * (width / 2 - .08), .16, height, .15, pigment.plank, 'timber'),
      course(span, y + (side === -1 ? 0 : height - .14), 0, width + .18, .14, .16, pigment.plank, 'timber'));
  }
  for (let n = 1; n < 6; n++) boxes.push(course(span, y, (n / 6 - .5) * width, .065, height, .124, pigment.jade, 'timber'));
  for (let n = 1; n < 4; n++) boxes.push(course(span, y + height * n / 4, 0, width, .064, .128, pigment.jade, 'timber'));
  return boxes;
}

export function tiledFloor(id: string, x: number, z: number, w: number, d: number, ground: GroundHeight, cool = false): PropGroup {
  const cols = Math.ceil(w / 1.33), rows = Math.ceil(d / 1.33), boxes: CubeArt[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const px = x + w * ((col + .5) / cols - .5), pz = z + d * ((row + .5) / rows - .5);
    const pigment = cool && (row === 0 || row === rows - 1 || col === 0 || col === cols - 1) ? 0xb58e68 : cool ? 0xc59b73 : 0xd9b086;
    boxes.push(piece(px, ground(px, pz) + .019, pz, w / cols - .025, .040, d / rows - .028,
      shade(pigment, .94 + Math.floor(hash(col, row, 98) * 6) * .021), 'stone', 'dressed'));
  }
  return { id: `spring-${id}`, x, y: ground(x, z), z, boxes };
}

export function shadeCloth(id: string, x: number, y: number, z: number, w: number, d: number): PropGroup {
  const boxes = [-1, 1].flatMap((side) => [piece(x + side * w * .48, y - .13, z, .24, .23, d + .35, pigment.plank, 'timber'),
    piece(x, y - .12, z + side * d * .48, w + .50, .23, .23, pigment.plank, 'timber')]);
  const lanes = Math.ceil(w / .62);
  const dyes = x < 0 ? [0x13668b, 0x2499a5, 0x54bcb0] : [0xa43c56, 0xca4e54, 0xe77955];
  for (let n = 0; n < lanes; n++) {
    const tone = n % 5 === 0 ? 0xffcd7e : dyes[n % 3];
    const px = x + w * ((n + .5) / lanes - .5);
    for (const side of [-1, 1]) {
      boxes.push({ ...piece(px, y, z + side * d / 4, w / lanes + .012, .072, d / 2 + .019, tone, 'cloth'), riseZ: side * .20 },
        piece(px, y - .06, z + side * d / 2, w / lanes + .008, .17, .071, tone, 'cloth'));
    }
  }
  return { id: `spring-${id}`, x, y, z, boxes, cutaway: { width: w, depth: d, bottom: y - .22 } };
}
