import type { EnvironmentStyle } from '../environment';
import type { ArtTexture } from './artTextures';
import { hash } from './cubeArt';

type Variant = Exclude<EnvironmentStyle, 'classic'>;
type Paint = CanvasRenderingContext2D;
const area = 128;
const axis = Math.PI * 2 / area;

const washes: Record<Variant, Record<ArtTexture, string>> = {
  sunlit: { sand: '#fff5df', stone: '#fff1dc', brick: '#ffe6cf', tile: '#e4fffb', timber: '#ffead4', cloth: '#fff4d6', salt: '#faf6ed', water: '#d6fdf7' },
  saltglass: { sand: '#fbfbec', stone: '#ebede6', brick: '#f4f3e6', tile: '#cde5e6', timber: '#e3e5d9', cloth: '#f5f1df', salt: '#f6fcf4', water: '#d6f4f5' },
  honey: { sand: '#fff0cf', stone: '#ffe4c6', brick: '#ffd9b1', tile: '#fff1d0', timber: '#edc398', cloth: '#ffe4aa', salt: '#fff5e0', water: '#d4f7e7' },
};

function grain(coat: Paint, seed: number, count: number, amount: number) {
  coat.fillStyle = '#fffdf2';
  coat.globalAlpha = amount * .54;
  for (let i = 0; i < count; i++) {
    coat.fillRect(hash(i, 5, seed) * area, hash(i, 19, seed) * area, .55 + hash(i, 8, seed) * 1.6, 1 + hash(i, 15, seed));
  }
  coat.fillStyle = '#7c6457';
  coat.globalAlpha = amount;
  for (let i = 0; i < count * .68; i++) {
    coat.fillRect(hash(i, 17, seed) * area, hash(i, 11, seed) * area, .58 + hash(i, 1, seed) * 1.05, .62 + hash(i, 3, seed));
  }
  coat.globalAlpha = 1;
}

function waves(coat: Paint, rows: number, rise: number, frequency: number, tint: string, contrast: number) {
  const step = area / rows;
  for (let row = -1; row <= rows; row++) {
    const y = row * step;
    const shift = row % rows * .37;
    coat.beginPath();
    coat.moveTo(0, y + Math.sin(shift) * rise);
    for (let x = 4; x <= area; x += 4) coat.lineTo(x, y + Math.sin(x * axis * frequency + shift) * rise);
    coat.strokeStyle = tint;
    coat.globalAlpha = contrast;
    coat.lineWidth = step * .20;
    coat.stroke();
    coat.strokeStyle = '#fff8e7';
    coat.lineWidth = 1.2;
    coat.globalAlpha = contrast * 1.4;
    coat.stroke();
  }
  coat.globalAlpha = 1;
}

function saltCrust(coat: Paint, seed: number, count: number, strength: number) {
  const step = area / count;
  const node = (column: number, row: number) => {
    const x = (column + count) % count, y = (row + count) % count;
    return [column * step + (hash(x, y, seed) - .5) * step * .49,
      row * step + (hash(x, y, seed + 78) - .5) * step * .52] as const;
  };
  for (let row = -1; row <= count; row++) for (let column = -1; column <= count; column++) {
    const points = [node(column, row), node(column + 1, row), node(column + 1, row + 1), node(column, row + 1)];
    const value = hash((column + count) % count, (row + count) % count, seed + 98);
    coat.beginPath();
    coat.moveTo(...points[0]);
    for (const point of points.slice(1)) coat.lineTo(...point);
    coat.closePath();
    coat.fillStyle = value < .52 ? '#ffffff' : '#a69e96';
    coat.globalAlpha = strength * (.31 + value * .37);
    coat.fill();
    coat.globalAlpha = strength * .89;
    coat.strokeStyle = '#9b948a';
    coat.lineWidth = .85;
    coat.stroke();
  }
  coat.globalAlpha = 1;
}

function clayMasonry(coat: Paint, style: Variant) {
  const rows = style === 'saltglass' ? 3 : 4;
  const height = area / rows;
  const mortar = style === 'saltglass' ? '#faf9e7' : style === 'honey' ? '#835947' : '#b59176';
  for (let row = 0; row < rows; row++) for (let column = -1; column <= 3; column++) {
    const x = column * 64 + (row % 2) * 32;
    const y = row * height;
    const variation = hash((column + 8) % 2, row, 944);
    coat.fillStyle = '#9e715e';
    coat.globalAlpha = variation * (style === 'sunlit' ? .23 : .29);
    coat.fillRect(x, y, 64, height);
    coat.globalAlpha = style === 'saltglass' ? .77 : .53;
    coat.fillStyle = mortar;
    coat.fillRect(x, y, 64, 1.8);
    coat.fillRect(x, y, 1.4, height);
    coat.globalAlpha = .57;
    coat.fillStyle = '#ffffed';
    coat.fillRect(x + 4, y + 3, 55, 1.3);
  }
  coat.globalAlpha = 1;
}

function glaze(coat: Paint, style: Variant, fluid: boolean) {
  if (fluid) {
    waves(coat, style === 'saltglass' ? 9 : 6, style === 'sunlit' ? 6 : 3, 2, '#78b0a6', .32);
    return;
  }
  const span = style === 'saltglass' ? 32 : 42.67;
  const stroke = style === 'honey' ? '#8a6455' : '#718989';
  for (let row = 0; row < 4; row++) for (let column = -1; column <= 4; column++) {
    const x = column * span + row % 2 * span * .5;
    const y = row * 32;
    coat.strokeStyle = stroke;
    coat.lineWidth = style === 'saltglass' ? 1.45 : 1.05;
    coat.globalAlpha = .48;
    coat.strokeRect(x + 1.6, y + 1.4, span - 3, 29);
    coat.fillStyle = '#ffffff';
    coat.globalAlpha = style === 'sunlit' ? .87 : .60;
    coat.fillRect(x + 4, y + 3, span - 8, 1.8);
    coat.fillRect(x + 12, y + 5.25, span * .40, .92);
  }
  coat.globalAlpha = 1;
}

function fibers(coat: Paint, style: Variant, cloth: boolean) {
  const seed = style === 'saltglass' ? 904 : style === 'honey' ? 453 : 167;
  const step = cloth ? (style === 'saltglass' ? 2 : 4) : 4;
  for (let i = 0; i < area; i += step) {
    const tone = hash(i, 32, seed);
    coat.fillStyle = style === 'honey' ? '#8e6449' : style === 'saltglass' ? '#868e85' : '#8c6a5e';
    coat.globalAlpha = tone * (cloth ? .40 : .47);
    coat.fillRect(i, 0, cloth ? 1.15 : 1.65, area);
    if (cloth) {
      coat.fillRect(0, i, area, .84);
      coat.fillStyle = '#fff9e1';
      coat.globalAlpha = (1 - tone) * .53;
      for (let column = 0; column < area; column += step * 2) coat.fillRect(column + i % (step * 2), i + 1, step, 1.13);
    } else {
      coat.fillStyle = '#fff3dd';
      coat.globalAlpha = (1 - tone) * .42;
      coat.fillRect(i + 1.8, 0, 1.32, area);
    }
  }
  coat.globalAlpha = 1;
}

export function paintFinishVariant(coat: Paint, material: ArtTexture, style: Variant) {
  coat.fillStyle = washes[style][material];
  coat.fillRect(0, 0, area, area);
  const seed = material.length * 163 + (style === 'sunlit' ? 930 : style === 'honey' ? 478 : 373);

  if (material === 'sand') {
    if (style === 'honey') waves(coat, 4, 6.3, 1, '#9b644d', .24);
    if (style === 'saltglass') saltCrust(coat, seed, 5, .33);
    grain(coat, seed, 490, style === 'sunlit' ? .095 : .22);
    return;
  }
  if (material === 'stone') {
    if (style === 'honey') waves(coat, 9, 2.1, 1, '#795745', .43);
    else if (style === 'saltglass') saltCrust(coat, seed, 4, .33);
    else waves(coat, 4, 1.6, 1, '#aa7962', .19);
  }
  if (material === 'salt') saltCrust(coat, seed, style === 'saltglass' ? 6 : 4, style === 'saltglass' ? .60 : .24);
  if (material === 'brick') clayMasonry(coat, style);
  if (material === 'tile' || material === 'water') glaze(coat, style, material === 'water');
  if (material === 'cloth' || material === 'timber') fibers(coat, style, material === 'cloth');
  grain(coat, seed, 290, style === 'sunlit' ? .13 : .23);
}
