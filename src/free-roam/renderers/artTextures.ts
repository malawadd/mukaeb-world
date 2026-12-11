import { CanvasSource, Texture } from 'pixi.js';
import type { EnvironmentStyle } from '../environment';
import { paintFinishVariant } from './artFinishPatterns';
import { hash } from './cubeArt';
import { surfaceCanvas } from '../../workshop/materials';

export const artTextureSize = 128;
export const artFinishes = ['sand', 'stone', 'brick', 'tile', 'timber', 'cloth', 'salt', 'water'] as const;
export type ArtTexture = (typeof artFinishes)[number];
const size = artTextureSize;

function weather(coat: CanvasRenderingContext2D, seed: number, intensity = 1) {
  for (let i = 0; i < 1520; i++) {
    const x = hash(i, 4, seed) * size;
    const y = hash(i, 18, seed) * size;
    const tone = hash(i, 26, seed);
    coat.fillStyle = tone > .60 ? `rgba(255,255,255,${tone * .55 * intensity})` : `rgba(72,56,48,${(1 - tone) * .25 * intensity})`;
    coat.fillRect(x, y, .6 + hash(i, 27, seed) * 2.3, .62 + hash(i, 28, seed) * 1.15);
  }
}

function rock(coat: CanvasRenderingContext2D, depth: number) {
  for (let i = 0; i < 16; i++) {
    const y = i * 8 + hash(i, 45, depth) * 6;
    const dark = i % 5 === 2 ? .34 : .10 + hash(i, 47, depth) * .13;
    coat.fillStyle = `rgba(64,44,43,${dark})`;
    coat.beginPath();
    coat.moveTo(0, y);
    for (let x = 0; x <= size + 4; x += 8) coat.lineTo(x, y + (hash(x, i, 31) - .5) * 3.8);
    coat.lineTo(size, y + 2.1);
    coat.lineTo(0, y + 2);
    coat.fill();
  }
}

function bricks(coat: CanvasRenderingContext2D) {
  for (let row = 0; row < 4; row++) {
    coat.fillStyle = '#a19a8d';
    coat.fillRect(0, row * 32 + 1, size, 2);
    for (let col = -1; col < 4; col++) {
      const x = col * 45 + (row % 2) * 20;
      const light = .15 + hash(col, row, 371) * .48;
      coat.fillStyle = `rgba(88,72,64,${light * .32})`;
      coat.fillRect(x + 4, row * 32 + 4, 42, 27);
      coat.fillStyle = '#a19a8d';
      coat.fillRect(x + 2, row * 32 + 2, 1.6, 29);
      coat.fillStyle = '#fffbf4';
      coat.fillRect(x + 4, row * 32 + 4, 40, 1.1);
    }
  }
}

function tile(coat: CanvasRenderingContext2D) {
  coat.strokeStyle = 'rgba(60,62,49,.48)';
  for (let line = 0; line < 4; line++) {
    coat.beginPath();
    coat.rect(line * 32 + 1, 1, 29, size - 2);
    coat.stroke();
  }
  coat.fillStyle = '#f8f8f3';
  for (let line = 0; line < 4; line++) {
    coat.fillRect(line * 32 + 3, 6, 25, 1.2);
    coat.fillRect(line * 32 + 4, 94, 19, 1.1);
  }
}

function linearFibers(coat: CanvasRenderingContext2D, finish: 'cloth' | 'timber') {
  for (let i = 0; i < size; i++) {
    const value = hash(i, 5, 13);
    coat.fillStyle = `rgba(90,72,52,${value * (finish === 'cloth' ? .20 : .38)})`;
    coat.fillRect(i, 0, finish === 'cloth' ? .65 : 1.4, size);
    if (finish === 'cloth') coat.fillRect(0, i, size, .50);
  }
  coat.fillStyle = '#faf0d7';
  coat.fillRect(0, 3, size, 1);
  coat.fillRect(0, size - 4, size, 1);
}

const studies: Record<ArtTexture, string> = {
  brick: 'brick', tile: 'mosaic', cloth: 'cloth', water: 'water', timber: 'wood', stone: 'sandstone', salt: 'crystal', sand: 'sand',
};

export function finishStudy(context: CanvasRenderingContext2D, material: ArtTexture) {
  // Keep the regional wash and lighting. Paint the workshop detail once per reusable map.
  context.save();
  context.globalAlpha = material === 'water' || material === 'cloth' || material === 'tile' ? .32 : .18;
  context.drawImage(surfaceCanvas(studies[material]), 0, 0, size, size);
  context.restore();
}

export function paintArtTexture(context: CanvasRenderingContext2D, material: ArtTexture, style: EnvironmentStyle = 'classic') {
  if (style !== 'classic') {
    paintFinishVariant(context, material, style);
    finishStudy(context, material);
    return;
  }
  context.fillStyle = material === 'stone' ? '#e7e1d9' : material === 'sand' ? '#f7f6f3' : '#f0ece6';
  context.fillRect(0, 0, size, size);
  if (material === 'stone' || material === 'salt') rock(context, material === 'stone' ? 73 : 84);
  if (material === 'brick') bricks(context);
  if (material === 'tile' || material === 'water') tile(context);
  if (material === 'cloth' || material === 'timber') linearFibers(context, material);
  weather(context, material.length * 98, material === 'sand' ? .28 : 1);
}

export function makeArtCanvas(material: ArtTexture, style: EnvironmentStyle = 'classic') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  paintArtTexture(context, material, style);
  return canvas;
}

export function makeArtTexture(material: ArtTexture, style: EnvironmentStyle = 'classic') {
  const canvas = makeArtCanvas(material, style);
  if (!canvas) return undefined;
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', addressMode: 'repeat', autoGenerateMipmaps: true });
  return new Texture({ source });
}
