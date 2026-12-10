import { texture } from './geometry';
import type { CostumeColors } from '../appearance';

export const colors = {
  blue: '#039bc5', light: '#53c0d8', ink: '#053f50', cream: '#ffe7c4',
  skin: '#93817f', red: '#b54f61', blush: '#f4adb0',
};

type Thread = Pick<CostumeColors, 'cream' | 'light' | 'ink'>;

function wovenStripe(c: CanvasRenderingContext2D, n: number, palette: Thread, back: boolean) {
  c.fillStyle = palette.ink;
  c.globalAlpha = .46;
  c.fillRect(n * .344, 0, n * .312, n);
  c.globalAlpha = 1;
  c.fillStyle = palette.cream;
  c.fillRect(n * .385, 0, n * .23, n);
  for (const x of [.32, .66]) {
    for (let i = 0; i < 11; i++) c.fillRect(n * x, n * (i + .2) / 11, n * .02, n * .041);
  }
  if (!back) return;

  // Match the gate inlay at a size that survives the overhead sprite bake.
  c.save();
  c.translate(n * .5, n * .56);
  c.rotate(Math.PI / 4);
  for (const [width, thread] of [[.345, palette.ink], [.285, palette.cream], [.22, palette.ink],
    [.15, palette.light], [.076, palette.cream]] as const) {
    const size = width * n;
    c.fillStyle = thread;
    c.fillRect(-size * .5, -size * .5, size, size);
  }
  c.restore();
}

export function cloth(color: string, side: string, palette: Thread = colors, traveler = false) {
  return texture((c, n) => {
    c.fillStyle = color; c.fillRect(0, 0, n, n);
    if (side === 'cape') {
      c.fillStyle = palette.ink;
      c.globalAlpha = .48;
      c.fillRect(0, 0, n, n * .19);
      c.fillRect(0, n * .71, n, n * .29);
      c.globalAlpha = 1;
      c.fillStyle = palette.cream;
      c.fillRect(0, n * .75, n, n * .045);
      for (let i = 0; i < 9; i++) c.fillRect(n * (i + .28) / 9, n * .85, n * .048, n * .065);
      return;
    } else if (traveler) {
      c.strokeStyle = palette.cream; c.lineWidth = 9; c.strokeRect(15, 15, n - 30, n - 30);
    } else if (side === 'top' || side === 'back') {
      wovenStripe(c, n, palette, side === 'back');
    }
    if (side === 'side' && !traveler) { c.fillStyle = palette.light; c.fillRect(n * .70, 0, n * .12, n); }
    if (side === 'top') { c.fillStyle = palette.ink; c.fillRect(0, n * .54, n, n * .026); }
    c.strokeStyle = palette.ink; c.globalAlpha = .3; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 173 + 52) % 460) / 512 * n;
      const y = ((i * 127 + 70) % 450) / 512 * n;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 13); c.lineTo(x + 11, y + 2); c.stroke();
    }
  }, side === 'cape' ? 128 : 512).map;
}

export { paintFace as drawFace } from './facePainter';
