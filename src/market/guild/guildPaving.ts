import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { guildHall } from './guildLayout';
import { guildStone } from './guildPortal';

const { x, z, w, d } = guildHall;
const { bronze, ivory, gold, lapis, deep, jade, glass } = guildStone;
const cream = 0xf9d295;
const turn = Math.PI / 4;

function flagstones() {
  const grid: CubeArt[] = [craft(x, .037, z, w, .008, d, 0xba9463, 'tile')];
  const columns = 15, rows = 21;
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const u = i - 7, v = j - 10;
      const field = Math.abs(u) === 3 || Math.abs(v) === 3;
      const tone = field ? (i + j) % 4 ? jade : gold : Math.abs(v) <= 2 || Math.abs(u) <= 2 ? cream : ivory;
      grid.push(craft(x + u * (w / columns), .048, z + v * (d / rows), w / columns - .026,
        .011, d / rows - .026, shade(tone, .89 + hash(i, j, 634) * .13), 'tile'));
    }
  }
  for (const side of [-1, 1]) {
    for (const inset of [2.55, 3.37]) {
      grid.push(
        craft(x + side * inset, .060, z, .085, .004, d, lapis, 'tile'),
        craft(x, .060, z + side * inset * .95, w, .004, .079, lapis, 'tile'),
      );
    }
    for (let i = -9; i <= 9; i++) {
      grid.push(craft(x + side * 2.96, .066, z + i * (d / rows), .34, .003, .34,
        i % 2 ? cream : lapis, 'tile', undefined, turn));
    }
  }
  return grid;
}

function compass() {
  const pieces: CubeArt[] = [];
  const tile = (layer: number, angle: number, r: number, width: number, depth: number, dye: number, yaw = angle) =>
    craft(x + Math.sin(angle) * r, .071 + layer * .004, z + Math.cos(angle) * r, width, .003, depth, dye, 'tile', undefined, yaw);
  // A rose with four destination needles marks the main crossroads.
  for (const [layer, size, color] of [[0, 3.36, deep], [1, 3.23, gold], [2, 3.02, lapis], [3, 2.77, glass], [4, 2.62, deep]]) {
    pieces.push(tile(layer, 0, 0, size, size, color), tile(layer, turn, 0, size, size, color));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * turn;
    const color = i % 2 ? gold : cream;
    for (let k = 0; k < 5; k++) {
      pieces.push(tile(5, a, .42 + k * .23, .67 - .131 * k, .25, color));
    }
    pieces.push(tile(6, a, 1.68, .19, .19, color, a + turn));
  }
  pieces.push(tile(7, turn, 0, .93, .93, bronze), tile(8, turn, 0, .78, .78, gold),
    tile(9, turn, 0, .54, .54, lapis), tile(10, 0, 0, .23, .23, glass));
  return pieces;
}
export const guildPaving = [...flagstones(), ...compass()];
