import { shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft } from '../free-roam/renderers/storybookKit';

const cedar = 0x553341;
const brass = 0xe8a347;
const ivory = 0xffdf94;

/** The cloth is high at both spars. Each panel meets the slope of its neighbour. */
export function marketCanopy(x: number, z: number, w: number, d: number, h: number, tone: number, trim = ivory) {
  const parts: CubeArt[] = [];
  const front = z + d / 2;
  const piece = w / 9;
  const curve = (t: number) => h - .08 + .42 * Math.pow(t / 4.5, 2);
  const drop = .45;
  for (let i = -4; i <= 4; i++) {
    const u = x + i * piece;
    const edge = Math.abs(i);
    const riseX = curve(i + .5) - curve(i - .5);
    const height = (curve(i + .5) + curve(i - .5)) / 2;
    const dye = edge === 3 ? trim : shade(tone, edge === 1 ? .75 : edge === 4 ? .64 : 1.08);
    const tip = height - drop / 2;
    const scallop = i % 2 === 0 ? .34 : .23;
    parts.push(
      { ...craft(u, height, z, piece + .006, .064, d, dye, 'cloth'), riseX, riseZ: -drop },
      { ...craft(u, tip - scallop, front, piece + .006, scallop, .076, dye, 'cloth'), riseX },
      { ...craft(u, tip - scallop, front + .014, piece + .007, .055, .089, brass, 'tile'), riseX },
    );
    if (!(i % 2)) {
      parts.push(craft(u, tip - scallop - .073, front, .094, .125, .09, ivory, 'tile', 'outcrop'));
    }
  }
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 - .14);
    const base = h + .04;
    parts.push(
      craft(px, .015, front - .16, .154, base + .18, .154, cedar, 'timber'),
      craft(px, .015, z - d * .44, .14, base + .49, .14, cedar, 'timber'),
      craft(px, .015, front - .16, .3, .39, .3, shade(tone, .53), 'tile', 'dressed'),
      craft(px, .34, front - .16, .31, .07, .31, brass, 'tile', 'dressed'),
      craft(px, base - .37, front - .16, .31, .16, .31, brass, 'tile', 'dressed'),
      craft(px, base + .18, front - .16, .24, .18, .24, brass, 'tile', 'dressed'),
      craft(px, base + .35, front - .16, .168, .19, .168, ivory, 'lamp', 'outcrop'),
    );
  }
  return parts;
}
