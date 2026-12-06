import { costumeColors, defaultAppearance, type MukaebAppearance } from './appearance';
import { skinTone } from './characterFeatures';

export type FaceReaction = {
  blink?: number; happy?: boolean; reading?: boolean; questioning?: boolean; expression?: 'focused' | 'hurt' | 'effort';
  mouth?: number; brow?: number;
};
export type FaceCommand = ['M' | 'L', number, number] | ['Q', number, number, number, number] | ['C', number, number, number, number, number, number] | ['Z'];
type Ink = { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number };
export type FaceShape = Ink & ({ kind: 'ellipse'; x: number; y: number; rx: number; ry: number } | { kind: 'path'; commands: FaceCommand[] } | { kind: 'rect'; x: number; y: number; width: number; height: number });
export const facePath = (commands: FaceCommand[]) => commands.map(([command, ...points]) => `${command}${points.join(' ')}`).join(' ');

export function faceDrawing(appearance: MukaebAppearance = defaultAppearance, reaction: FaceReaction = {}): FaceShape[] {
  const p = costumeColors(appearance), tone = skinTone(appearance), traveler = appearance.outfitId === 'traveler';
  const cute = appearance.faceStyleId === 'cute', serious = appearance.faceStyleId === 'serious';
  const detail = tone.dark ? '#f1d4b6' : p.ink, blink = Math.max(0, Math.min(1, reaction.blink ?? 0)), squeeze = 1 - blink * .8;
  const expression = reaction.expression;
  const brow = Math.max(-1, Math.min(1, reaction.brow ?? 0));
  const mouth = Math.max(0, Math.min(1, reaction.mouth ?? 0));
  const shapes: FaceShape[] = [];
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, extra: Ink = {}) => shapes.push({ kind: 'ellipse', x, y, rx, ry, fill, ...extra });
  const path = (commands: FaceCommand[], extra: Ink) => shapes.push({ kind: 'path', commands, ...extra });
  shapes.push({ kind: 'rect', x: 0, y: 0, width: 512, height: 512, fill: traveler ? p.blue : p.ink });
  path([['M', 30, 482], ['L', 30, 328], ['C', 51, 205, 123, 128, 241, 67], ['C', 333, 77, 420, 143, 471, 220], ['L', 471, 482], ['Z']],
    { fill: p.skin, ...(traveler ? { stroke: p.cream, strokeWidth: 13 } : {}) });
  shapes.push({ kind: 'rect', x: 18, y: 480, width: 474, height: 32, fill: traveler ? p.cream : p.light });
  for (const x of [148, 369]) {
    const y = reaction.reading ? 340 : 316;
    if (blink > .75) {
      path([['M', x - 30, y], ['Q', x, y + 10, x + 30, y]], { stroke: detail, strokeWidth: 8 });
    } else {
      const outline: Ink = tone.dark ? { stroke: '#f1d4b6', strokeWidth: 3.5 } : {};
      if (appearance.eyeStyleId === 'almond') {
        path([['M', x - 46, y], ['Q', x, y - 54 * squeeze, x + 46, y], ['Q', x, y + 54 * squeeze, x - 46, y], ['Z']], { fill: p.ink, ...outline });
      } else {
        const round = appearance.eyeStyleId === 'round', sparkle = appearance.eyeStyleId === 'sparkle';
        ellipse(x, y, round ? 46 : sparkle ? 42 : 36, (round ? 46 : sparkle ? 58 : 54) * squeeze, p.ink, outline);
      }
      const sparkle = appearance.eyeStyleId === 'sparkle', almond = appearance.eyeStyleId === 'almond', highlight = sparkle ? 12 : almond ? 6 : 8;
      ellipse(x + 10, y - (almond ? 9 : 20) * squeeze, highlight, highlight * squeeze, '#fff7e6');
      if (sparkle) {
        ellipse(x - 13, y + 21 * squeeze, 5, 5 * squeeze, '#fff7e6');
        path([['M', x - 13, y - 17 * squeeze], ['L', x - 8, y - 9 * squeeze], ['L', x - 13, y - squeeze], ['L', x - 18, y - 9 * squeeze], ['Z']], { fill: '#fff7e6' });
      }
    }
    if (!serious) ellipse(x + (x < 200 ? -18 : 22), 408, cute ? 24 : 17, cute ? 16 : 12, tone.dark ? '#e6a09b' : p.blush, { opacity: cute ? .9 : .75 });
    if (expression) {
      const slope = (x < 200 ? 1 : -1) * (expression === 'hurt' ? -1 : 1);
      path([['M', x - 34, 250 - slope * 12], ['L', x + 34, 250 + slope * 12]], { stroke: detail, strokeWidth: 9 });
    } else if (!reaction.questioning && (cute || serious || brow !== 0)) {
      const lift = Math.max(0, brow) * 13;
      const inclination = (x < 200 ? 1 : -1) * Math.min(0, brow) * 9;
      const base = (cute ? 243 : 250) - lift;
      path([['M', x - 28, base - inclination], ['Q', x, (cute ? 231 : 248) - lift - Math.max(0, brow) * 5,
        x + 27, base + inclination + (cute ? 0 : 1)]], { stroke: detail, strokeWidth: cute ? 5 : 7, opacity: .85 });
    }
  }
  const start = cute ? 224 : 235, end = cute ? 296 : 286;
  const curve = reaction.questioning ? serious ? 390 : 374 : reaction.happy ? serious ? 414 : cute ? 442 : 430 : serious ? 397 : cute ? 420 : 407;
  if (mouth > .12) {
    const width = 34 - 9 * mouth;
    const height = 5 + 22 * mouth;
    path([['M', 260 - width, 395], ['Q', 260, 392 - .36 * height, 260 + width, 395],
      ['Q', 260, 397 + height * 1.7, 260 - width, 395], ['Z']], { fill: detail });
  } else if (expression === 'hurt' || expression === 'effort') {
    ellipse(260, 397, expression === 'hurt' ? 22 : 27, expression === 'hurt' ? 18 : 10, detail);
  } else {
    path([['M', start, 395], ['Q', 260, curve, end, 395]], { stroke: detail, strokeWidth: cute ? 6 : 5 });
  }
  if (reaction.questioning) {
    path([['M', 119, 254], ['Q', 147, 246, 178, 259]], { stroke: detail, strokeWidth: 8 });
    path([['M', 338, 233], ['Q', 367, 246, 396, 219]], { stroke: detail, strokeWidth: 8 });
  }
  if (appearance.markingId === 'freckles') {
    for (const [x, y] of [[77, 401], [98, 413], [119, 423], [398, 423], [419, 413], [440, 401]]) ellipse(x, y, 4.5, 4, tone.dark ? '#e6bb95' : '#785442', { opacity: .7 });
  }
  if (appearance.markingId === 'scar') {
    path([['M', 429, 370], ['L', 400, 428]], { stroke: tone.dark ? '#dfb49a' : '#986b68', strokeWidth: 6 });
    path([['M', 433, 373], ['L', 405, 428]], { stroke: tone.dark ? '#f0d0b2' : '#e0b7aa', strokeWidth: 2.5, opacity: .8 });
  }
  return shapes;
}
