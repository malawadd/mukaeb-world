import { texture } from './geometry';
import type { CostumeColors } from '../appearance';

export const colors = {
  blue: '#039bc5', light: '#53c0d8', ink: '#053f50', cream: '#ffe7c4',
  skin: '#93817f', red: '#b54f61', blush: '#f4adb0',
};

export function cloth(color: string, side: string, palette: Pick<CostumeColors, 'cream' | 'light' | 'ink'> = colors, traveler = false) {
  return texture((c, n) => {
    c.fillStyle = color; c.fillRect(0, 0, n, n);
    if (traveler) {
      c.strokeStyle = palette.cream; c.lineWidth = 9; c.strokeRect(15, 15, n - 30, n - 30);
    } else if (side === 'top' || side === 'back') {
      c.fillStyle = palette.cream; c.fillRect(n * .37, 0, n * .23, n);
    }
    if (side === 'side' && !traveler) { c.fillStyle = palette.light; c.fillRect(n * .70, 0, n * .12, n); }
    if (side === 'top') { c.fillStyle = palette.ink; c.fillRect(0, n * .54, n, n * .026); }
    c.strokeStyle = palette.ink; c.globalAlpha = .3; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 173 + 52) % 460) / 512 * n;
      const y = ((i * 127 + 70) % 450) / 512 * n;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 13); c.lineTo(x + 11, y + 2); c.stroke();
    }
  }).map;
}

export { paintFace as drawFace } from './facePainter';
